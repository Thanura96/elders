"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  priceToCents,
  formatCents,
  BOOKING_CURRENCY,
  centsToMajor,
  MIN_PROVIDER_PRICE_CENTS,
} from "@/lib/money";
import { hasCapability, isProvider } from "@/lib/capabilities";
import {
  CreateBookingSchema,
  ProviderPriceSchema,
  validateBookingTime,
} from "@/lib/validations/booking";
import { assertBookableSlot } from "@/lib/availability";
import { generateBookingReference } from "@/lib/booking-reference";
import { getPlatformSettings, splitPayment } from "@/lib/platform";
import { decideCancellationRefund } from "@/lib/booking-policy";
import { isEitherBlocked } from "@/lib/blocking";
import { recordPaymentEvent } from "@/lib/payments/ledger";
import { getPaymentGateway, getConfiguredPaymentProvider, isPaymentConfigured } from "@/lib/payments";
import { occupancyTicks } from "@/lib/booking-slots";
import {
  isCancellableStatus,
  isCompletableStatus,
} from "@/lib/booking-status";
import { checkRateLimit } from "@/lib/rate-limit";

function providerPriceCents(provider: {
  priceCents: number | null;
  pricePerSession: number | null;
}) {
  if (
    typeof provider.priceCents === "number" &&
    provider.priceCents >= MIN_PROVIDER_PRICE_CENTS
  ) {
    return provider.priceCents;
  }
  if (typeof provider.pricePerSession === "number") {
    return priceToCents(provider.pricePerSession);
  }
  throw new Error("Provider has not set a meeting price.");
}

export async function updateProviderPricingAction(pricePerSession: number) {
  const session = await auth();
  if (!session?.user?.id || !isProvider(session.user)) {
    return { error: "Only providers can set a meeting price." };
  }

  const parsed = ProviderPriceSchema.safeParse({ pricePerSession });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter a valid meeting price." };
  }

  try {
    const cents = priceToCents(parsed.data.pricePerSession);
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        pricePerSession: parsed.data.pricePerSession,
        priceCents: cents,
      },
    });
    revalidatePath("/dashboard");
    revalidatePath("/explore");
    return { success: true };
  } catch (error) {
    console.error("Unable to update meeting price", error);
    return { error: "We could not save your meeting price. Please try again." };
  }
}

export async function createBookingAction(input: {
  providerId: string;
  topic: string;
  scheduledAt: string;
  durationMinutes: number;
  meetingLocationId: string;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "You must be signed in to book a meeting." };
  }

  const rate = checkRateLimit(`booking-create:${session.user.id}`, 20, 60 * 60 * 1000);
  if (!rate.allowed) {
    return { error: "Too many booking attempts. Please wait before trying again." };
  }

  const actor = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      accountStatus: true,
      role: true,
      capabilities: true,
      name: true,
      contactPhone: true,
    },
  });
  if (!actor || actor.accountStatus !== "ACTIVE") {
    return { error: "Your account cannot create bookings right now." };
  }
  if (!hasCapability(session.user, "MEMBER") && session.user.role !== "ADMIN") {
    return { error: "Enable the Member capability to book meetings." };
  }

  const parsed = CreateBookingSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please check your booking details." };
  }

  if (parsed.data.providerId === session.user.id) {
    return { error: "You cannot book a meeting with yourself." };
  }

  if (!actor.contactPhone) {
    return {
      error: "Add a private mobile number on My Profile before booking a meeting.",
    };
  }

  const scheduledAt = new Date(parsed.data.scheduledAt);
  const timeError = validateBookingTime(scheduledAt);
  if (timeError) return { error: timeError };

  if (await isEitherBlocked(session.user.id, parsed.data.providerId)) {
    return { error: "You cannot book a meeting with this person." };
  }

  const slotCheck = await assertBookableSlot({
    providerId: parsed.data.providerId,
    start: scheduledAt,
    durationMinutes: parsed.data.durationMinutes,
  });
  if (!slotCheck.ok) return { error: slotCheck.error };

  const [provider, location, settings] = await Promise.all([
    prisma.user.findFirst({
      where: {
        id: parsed.data.providerId,
        accountStatus: "ACTIVE",
        OR: [{ role: "PROVIDER" }, { capabilities: { has: "PROVIDER" } }],
      },
      select: {
        id: true,
        name: true,
        topics: true,
        pricePerSession: true,
        priceCents: true,
        contactPhone: true,
      },
    }),
    prisma.meetingLocation.findFirst({
      where: {
        id: parsed.data.meetingLocationId,
        active: true,
        approved: true,
      },
    }),
    getPlatformSettings(),
  ]);

  if (!provider) return { error: "That person is no longer available." };
  if (!provider.topics.includes(parsed.data.topic)) {
    return { error: "Please select one of their listed interests." };
  }
  if (!provider.contactPhone) {
    return {
      error: "This provider has not added private meeting contact details yet.",
    };
  }
  if (!location) {
    return { error: "Please choose an approved public meeting location." };
  }
  if (!isPaymentConfigured()) {
    return { error: "Online payments are not configured yet. Please try again later." };
  }

  let cents: number;
  try {
    cents = providerPriceCents(provider);
  } catch {
    return { error: "This provider has not set a meeting price yet." };
  }

  const split = splitPayment(cents, settings.platformFeeBps);
  const topicRow = await prisma.topic.findFirst({
    where: { name: parsed.data.topic, active: true },
    select: { id: true },
  });
  const ticks = occupancyTicks(scheduledAt, parsed.data.durationMinutes);
  if (ticks.length === 0) {
    return { error: "Invalid meeting duration." };
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      let meetingRef = generateBookingReference();
      for (let attempt = 0; attempt < 5; attempt++) {
        const clash = await tx.session.findUnique({
          where: { meetingRef },
          select: { id: true },
        });
        if (!clash) break;
        meetingRef = generateBookingReference();
      }

      const booking = await tx.session.create({
        data: {
          memberId: session.user.id,
          providerId: provider.id,
          topic: parsed.data.topic,
          topicId: topicRow?.id,
          price: centsToMajor(split.totalAmountCents),
          priceCents: split.priceCents,
          platformFeeCents: split.platformFeeCents,
          providerEarningsCents: split.providerEarningsCents,
          totalAmountCents: split.totalAmountCents,
          currency: settings.currency || BOOKING_CURRENCY,
          scheduledAt,
          endsAt: slotCheck.end,
          durationMinutes: parsed.data.durationMinutes,
          meetingLocationId: location.id,
          meetingDetails: `${location.name}, ${location.address}, ${location.city}`,
          status: "PENDING_PAYMENT",
          paymentStatus: "PENDING",
          paymentProvider: getConfiguredPaymentProvider(),
          type: "MEETING",
          meetingRef,
        },
      });

      await tx.bookingSlot.createMany({
        data: ticks.map((tick) => ({
          sessionId: booking.id,
          providerId: provider.id,
          scheduledAt: tick,
          endsAt: slotCheck.end,
          durationMinutes: parsed.data.durationMinutes,
        })),
      });

      return booking;
    });

    await prisma.notification.create({
      data: {
        userId: provider.id,
        type: "BOOKING_REQUEST",
        title: "New meeting request",
        body: `${actor.name ?? "A member"} requested ${parsed.data.topic} on ${scheduledAt.toLocaleString()} (${parsed.data.durationMinutes} min) at ${location.name}. Ref ${result.meetingRef}. Confirmed after payment.`,
        sessionId: result.id,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/schedule");
    revalidatePath("/explore");
    revalidatePath("/bookings");
    return { success: true, sessionId: result.id, bookingReference: result.meetingRef };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "That time was just booked. Please choose another available time." };
    }
    console.error("Unable to create booking", error);
    return { error: "We could not reserve that time. Please try again." };
  }
}

export async function completeBookingAction(sessionId: string) {
  const session = await auth();
  if (!session?.user?.id || !isProvider(session.user)) {
    return { error: "Only the booked provider can complete this meeting." };
  }

  const actor = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true },
  });
  if (!actor || actor.accountStatus !== "ACTIVE") {
    return { error: "Your account cannot complete meetings right now." };
  }

  const booking = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!booking || booking.providerId !== session.user.id || !booking.scheduledAt) {
    return { error: "Booking not found." };
  }
  if (!isCompletableStatus(booking.status)) {
    return { error: "Only confirmed meetings can be completed." };
  }
  if (booking.scheduledAt > new Date()) {
    return { error: "You can complete the meeting after its scheduled start time." };
  }
  if (booking.paymentStatus !== "PAID" && booking.paymentStatus !== "AUTHORIZED") {
    return { error: "This booking does not have a confirmed payment." };
  }

  const earnings =
    booking.providerEarningsCents ??
    booking.priceCents ??
    (booking.price ? Math.round(booking.price * 100) : 0);
  if (earnings < 1) {
    return { error: "This booking has invalid provider earnings." };
  }

  try {
    const completedAt = new Date();
    const changed = await prisma.session.updateMany({
      where: {
        id: booking.id,
        status: { in: ["CONFIRMED", "PAID"] },
        paymentStatus: { in: ["PAID", "AUTHORIZED"] },
      },
      data: {
        status: "COMPLETED",
        completedAt,
      },
    });
    if (!changed.count) {
      return { error: "This meeting was already completed or changed." };
    }

    await prisma.providerPayout.upsert({
      where: { bookingId: booking.id },
      create: {
        providerId: booking.providerId,
        bookingId: booking.id,
        amountCents: earnings,
        currency: (booking.currency || BOOKING_CURRENCY).toLowerCase(),
        status: "PENDING",
      },
      update: {},
    });

    await prisma.notification.create({
      data: {
        userId: booking.memberId,
        type: "PAYMENT_RELEASED",
        title: "Meeting completed",
        body: `Your meeting (${booking.meetingRef}) is complete. The provider will be paid by Connected after review.`,
        sessionId: booking.id,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/schedule");
    revalidatePath("/bookings");
    revalidatePath("/admin/payouts");
    revalidatePath(`/meetings/${booking.id}`);
    return { success: true };
  } catch (error) {
    console.error("Unable to complete booking", error);
    return { error: "We could not complete this meeting. Please try again." };
  }
}

export async function cancelBookingAction(sessionId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "You must be signed in to cancel a booking." };
  }

  const booking = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!booking || !booking.scheduledAt) {
    return { error: "Booking not found." };
  }
  if (booking.memberId !== session.user.id && booking.providerId !== session.user.id) {
    return { error: "You are not allowed to cancel this booking." };
  }
  if (!isCancellableStatus(booking.status)) {
    return { error: "This booking can no longer be cancelled." };
  }

  const settings = await getPlatformSettings();
  const totalCents =
    booking.totalAmountCents ??
    booking.priceCents ??
    (booking.price ? priceToCents(booking.price) : 0);

  const decision = decideCancellationRefund({
    scheduledAt: booking.scheduledAt,
    paymentStatus: booking.paymentStatus,
    totalAmountCents: totalCents,
    fullRefundHours: settings.fullRefundHours,
    lateCancelRefundPercent: settings.lateCancelRefundPercent,
  });

  if (!decision.eligible && decision.mode === "none" && booking.scheduledAt <= new Date()) {
    return { error: decision.reason };
  }

  const claimed = await prisma.session.updateMany({
    where: {
      id: booking.id,
      status: { in: ["PENDING", "PENDING_PAYMENT", "PAID", "CONFIRMED"] },
    },
    data: {
      status: decision.mode === "gateway_refund" ? "REFUND_PENDING" : "CANCELLED",
      cancelledAt: new Date(),
    },
  });
  if (!claimed.count) {
    return { error: "This booking was already cancelled or completed." };
  }

  try {
    if (decision.mode === "gateway_refund") {
      const externalId = booking.paymentExternalId || booking.stripePaymentIntentId;
      const orderId = booking.paymentOrderId;
      if (!externalId || !orderId) {
        return {
          error:
            "A refund is required but payment details are missing. Contact support — the booking was locked as refund pending.",
        };
      }

      const existingRefund = await prisma.paymentTransaction.findFirst({
        where: {
          bookingId: booking.id,
          status: { in: ["REFUND_PENDING", "REFUNDED", "PARTIALLY_REFUNDED"] },
        },
        select: { id: true },
      });
      if (existingRefund) {
        await prisma.bookingSlot.deleteMany({ where: { sessionId: booking.id } });
        return {
          success: true,
          refund: {
            mode: decision.mode,
            refundCents: decision.refundCents,
            reason: "Refund already in progress or completed.",
            label: formatCents(decision.refundCents, booking.currency || BOOKING_CURRENCY),
          },
        };
      }

      const providerName =
        booking.paymentProvider ?? getConfiguredPaymentProvider();
      const gateway = getPaymentGateway(providerName);
      const refund = await gateway.refundPayment({
        externalId,
        orderId,
        amountCents: decision.refundCents,
        currency: booking.currency || BOOKING_CURRENCY,
        reason: `Cancellation ${booking.meetingRef}`,
        idempotencyKey: `connected-refund-${booking.id}`,
      });

      if (!refund.ok) {
        return {
          error:
            refund.error ??
            "We could not process the refund automatically. Contact support — the booking is refund pending.",
        };
      }

      await recordPaymentEvent({
        gatewayEventId: `refund:${refund.refundId ?? booking.id}`,
        bookingId: booking.id,
        provider: providerName,
        orderId,
        externalId,
        refundExternalId: refund.refundId,
        amountCents: decision.refundCents,
        currency: booking.currency || BOOKING_CURRENCY,
        status: "REFUND_PENDING",
        rawType: "refund.create",
      });

      const full = decision.refundCents >= totalCents;
      await prisma.session.update({
        where: { id: booking.id },
        data: {
          status: "CANCELLED",
          paymentStatus: full ? "REFUNDED" : "PARTIALLY_REFUNDED",
        },
      });
    } else {
      await prisma.session.update({
        where: { id: booking.id },
        data: { status: "CANCELLED" },
      });
    }

    await prisma.bookingSlot.deleteMany({ where: { sessionId: booking.id } });

    const recipientId =
      session.user.id === booking.memberId ? booking.providerId : booking.memberId;
    await prisma.notification.create({
      data: {
        userId: recipientId,
        type: "BOOKING_CANCELLED",
        title: "Meeting cancelled",
        body: `Meeting ${booking.meetingRef} was cancelled. ${decision.reason}`,
        sessionId: booking.id,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/schedule");
    revalidatePath("/bookings");
    revalidatePath(`/meetings/${booking.id}`);
    return {
      success: true,
      refund: {
        mode: decision.mode,
        refundCents: decision.refundCents,
        reason: decision.reason,
        label: formatCents(decision.refundCents, booking.currency || BOOKING_CURRENCY),
      },
    };
  } catch (error) {
    console.error("Unable to cancel booking", error);
    return { error: "We could not cancel this booking. Please try again." };
  }
}
