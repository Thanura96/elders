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
} from "@/lib/booking-status";
import { checkRateLimit } from "@/lib/rate-limit";
import { paymentHoldExpiresAt, releaseExpiredPaymentHolds } from "@/lib/booking-holds";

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
  offerId?: string;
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
      contactPhone: true,
    },
  });
  if (!actor || actor.accountStatus !== "ACTIVE") {
    return { error: "Your account cannot create bookings right now." };
  }
  if (!hasCapability(actor, "MEMBER") && actor.role !== "ADMIN") {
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
  if (Number.isNaN(scheduledAt.getTime())) {
    return { error: "Please choose a valid date and time." };
  }

  if (await isEitherBlocked(session.user.id, parsed.data.providerId)) {
    return { error: "You cannot book a meeting with this person." };
  }

  const [provider, location, settings, offer, venue] = await Promise.all([
    prisma.user.findFirst({
      where: {
        id: parsed.data.providerId,
        accountStatus: "ACTIVE",
        providerPublished: true,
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
    parsed.data.offerId
      ? prisma.meetingOffer.findFirst({
          where: {
            id: parsed.data.offerId,
            providerId: parsed.data.providerId,
            active: true,
          },
          select: { id: true, topic: true, priceCents: true, durationMinutes: true },
        })
      : Promise.resolve(null),
    prisma.providerVenue.findFirst({
      where: {
        providerId: parsed.data.providerId,
        meetingLocationId: parsed.data.meetingLocationId,
        active: true,
      },
      select: { id: true },
    }),
  ]);

  if (!provider) return { error: "That person is no longer available." };
  if (parsed.data.offerId && !offer) {
    return { error: "That meeting offer is no longer available." };
  }
  const topic = offer?.topic ?? parsed.data.topic;
  const durationMinutes = offer?.durationMinutes ?? parsed.data.durationMinutes;
  if (!provider.topics.includes(topic)) {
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
  if (!venue) {
    return { error: "This person does not meet at that venue. Please choose one of their selected public venues." };
  }
  if (!isPaymentConfigured()) {
    return { error: "Online payments are not configured yet. Please try again later." };
  }

  let cents: number;
  try {
    cents = offer?.priceCents ?? providerPriceCents(provider);
  } catch {
    return { error: "This provider has not set a meeting price yet." };
  }

  await releaseExpiredPaymentHolds({ providerId: provider.id });
  const slotCheck = await assertBookableSlot({
    providerId: parsed.data.providerId,
    start: scheduledAt,
    durationMinutes,
  });
  if (!slotCheck.ok) return { error: slotCheck.error };

  const split = splitPayment(cents, settings.platformFeeBps);
  const topicRow = await prisma.topic.findFirst({
    where: { name: topic, active: true },
    select: { id: true },
  });
  const ticks = occupancyTicks(scheduledAt, durationMinutes + slotCheck.bufferMinutes);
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
          topic,
          topicId: topicRow?.id,
          offerId: offer?.id,
          price: centsToMajor(split.totalAmountCents),
          priceCents: split.priceCents,
          platformFeeCents: split.platformFeeCents,
          providerEarningsCents: split.providerEarningsCents,
          totalAmountCents: split.totalAmountCents,
          currency: settings.currency || BOOKING_CURRENCY,
          scheduledAt,
          endsAt: slotCheck.end,
          durationMinutes,
          meetingLocationId: location.id,
          meetingDetails: `${location.name}, ${location.address}, ${location.city}`,
          status: "PENDING_PAYMENT",
          paymentStatus: "PENDING",
          paymentProvider: getConfiguredPaymentProvider(),
          paymentExpiresAt: paymentHoldExpiresAt(),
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
          durationMinutes,
        })),
      });

      return booking;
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

/**
 * A meeting only reaches payout review when both people acknowledge it. This
 * avoids one person unilaterally releasing money after an in-person meeting.
 */
export async function acknowledgeMeetingCompletionAction(sessionId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "You must be signed in to confirm a meeting." };
  }

  const actor = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true },
  });
  if (!actor || actor.accountStatus !== "ACTIVE") {
    return { error: "Your account cannot confirm meetings right now." };
  }

  const booking = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!booking || !booking.scheduledAt) {
    return { error: "Booking not found." };
  }
  if (booking.memberId !== session.user.id && booking.providerId !== session.user.id) {
    return { error: "Only meeting participants can confirm attendance." };
  }
  if (!["CONFIRMED", "PAID"].includes(booking.status)) {
    return { error: "Only confirmed meetings can be marked as attended." };
  }
  if (booking.paymentStatus !== "PAID" && booking.paymentStatus !== "AUTHORIZED") {
    return { error: "This booking does not have a confirmed payment." };
  }
  const meetingEndsAt = booking.endsAt ?? new Date(booking.scheduledAt.getTime() + (booking.durationMinutes ?? 60) * 60_000);
  if (meetingEndsAt > new Date()) {
    return { error: "You can confirm attendance after the meeting's scheduled end time." };
  }

  const earnings =
    booking.providerEarningsCents ??
    booking.priceCents ??
    (booking.price ? Math.round(booking.price * 100) : 0);
  if (earnings < 1) {
    return { error: "This booking has invalid provider earnings." };
  }

  try {
    const acknowledgedAt = new Date();
    const confirmationField = booking.memberId === session.user.id ? "memberCompletedAt" : "providerCompletedAt";
    await prisma.session.updateMany({
      where: {
        id: booking.id,
        status: { in: ["CONFIRMED", "PAID"] },
        paymentStatus: { in: ["PAID", "AUTHORIZED"] },
      },
      data: {
        [confirmationField]: acknowledgedAt,
      },
    });
    const updated = await prisma.session.findUnique({ where: { id: booking.id } });
    if (!updated) return { error: "Meeting not found." };
    const bothConfirmed = Boolean(updated.memberCompletedAt && updated.providerCompletedAt);

    if (!bothConfirmed) {
      const waitingForId = booking.memberId === session.user.id ? booking.providerId : booking.memberId;
      await prisma.notification.create({
        data: {
          userId: waitingForId,
          type: "MEETING_COMPLETION_REQUEST",
          title: "Please confirm meeting attendance",
          body: `The other participant marked ${booking.meetingRef} as attended. Confirm only if the meeting took place as agreed.`,
          sessionId: booking.id,
        },
      });
      revalidatePath("/dashboard");
      revalidatePath("/schedule");
      revalidatePath(`/meetings/${booking.id}`);
      return { success: true, completed: false, waitingForOther: true };
    }

    const completedAt = new Date();
    const payoutEligibleAt = new Date(completedAt.getTime() + 48 * 60 * 60 * 1000);
    const changed = await prisma.session.updateMany({
      where: {
        id: booking.id,
        status: { in: ["CONFIRMED", "PAID"] },
        memberCompletedAt: { not: null },
        providerCompletedAt: { not: null },
      },
      data: { status: "COMPLETED", completedAt, payoutEligibleAt },
    });
    if (!changed.count && updated.status !== "COMPLETED") return { error: "This meeting was already changed." };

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
        userId: booking.providerId,
        type: "PAYOUT_READY",
        title: "Meeting completed — payout review starts soon",
        body: `${booking.meetingRef} was confirmed by both people. Connected can review the payout after the 48-hour safety window.`,
        sessionId: booking.id,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/schedule");
    revalidatePath("/bookings");
    revalidatePath("/admin/payouts");
    revalidatePath(`/meetings/${booking.id}`);
    return { success: true, completed: true, waitingForOther: false };
  } catch (error) {
    console.error("Unable to confirm meeting attendance", error);
    return { error: "We could not record your meeting confirmation. Please try again." };
  }
}

/** Kept as a compatibility alias for older clients. */
export async function completeBookingAction(sessionId: string) {
  return acknowledgeMeetingCompletionAction(sessionId);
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
