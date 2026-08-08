"use server";

import { Prisma, SessionStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStripe, isStripeConfigured, priceToCents } from "@/lib/stripe";
import { hasCapability, isProvider } from "@/lib/capabilities";
import {
  CreateBookingSchema,
  ProviderPriceSchema,
  validateBookingTime,
} from "@/lib/validations/booking";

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
    priceToCents(parsed.data.pricePerSession);
    await prisma.user.update({
      where: { id: session.user.id },
      data: { pricePerSession: parsed.data.pricePerSession },
    });
    revalidatePath("/dashboard");
    revalidatePath("/explore");
    return { success: true };
  } catch (error) {
    console.error("Unable to update meeting price", error);
    return { error: "We could not save your meeting price. Please try again." };
  }
}

/** @deprecated Use updateProviderPricingAction */
export const updateExpertPricingAction = updateProviderPricingAction;

export async function createBookingAction(input: {
  providerId?: string;
  expertId?: string;
  topic: string;
  scheduledAt: string;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "You must be signed in to book a meeting." };
  }
  if (!hasCapability(session.user, "MEMBER") && session.user.role !== "ADMIN") {
    return { error: "Enable the Member capability to book meetings." };
  }

  const providerId = input.providerId || input.expertId || "";
  const parsed = CreateBookingSchema.safeParse({
    providerId,
    topic: input.topic,
    scheduledAt: input.scheduledAt,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please check your booking details." };
  }

  const scheduledAt = new Date(parsed.data.scheduledAt);
  const timeError = validateBookingTime(scheduledAt);
  if (timeError) {
    return { error: timeError };
  }

  const provider = await prisma.user.findFirst({
    where: {
      id: parsed.data.providerId,
      OR: [{ role: "PROVIDER" }, { capabilities: { has: "PROVIDER" } }],
    },
    select: {
      id: true,
      name: true,
      topics: true,
      pricePerSession: true,
      stripeAccountId: true,
      stripeOnboardingComplete: true,
    },
  });

  if (!provider) {
    return { error: "That person is no longer available." };
  }
  if (!provider.topics.includes(parsed.data.topic)) {
    return { error: "Please select one of their listed interests." };
  }
  if (!provider.pricePerSession || provider.pricePerSession <= 0) {
    return { error: "This provider has not set a meeting price yet." };
  }
  if (!provider.stripeAccountId || !provider.stripeOnboardingComplete) {
    return { error: "This provider is not ready to accept secure payments yet." };
  }

  try {
    priceToCents(provider.pricePerSession);
    const result = await prisma.$transaction(async (tx) => {
      const provisionalRef = `meeting-${crypto.randomUUID()}`;
      const booking = await tx.session.create({
        data: {
          memberId: session.user.id,
          providerId: provider.id,
          topic: parsed.data.topic,
          price: provider.pricePerSession,
          scheduledAt,
          status: "PENDING",
          paymentStatus: "PENDING",
          type: "MEETING",
          meetingRef: provisionalRef,
        },
      });

      await tx.bookingSlot.create({
        data: {
          sessionId: booking.id,
          providerId: provider.id,
          scheduledAt,
        },
      });

      return tx.session.update({
        where: { id: booking.id },
        data: { meetingRef: `meeting-${booking.id}` },
      });
    });

    await prisma.notification.create({
      data: {
        userId: provider.id,
        type: "BOOKING_REQUEST",
        title: "New meeting request",
        body: `${session.user.name ?? "A member"} selected ${scheduledAt.toLocaleString()} for ${parsed.data.topic}. The booking will be confirmed when payment is authorized.`,
        sessionId: result.id,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/schedule");
    revalidatePath("/explore");
    revalidatePath("/bookings");
    return { success: true, sessionId: result.id };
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

  const booking = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!booking || booking.providerId !== session.user.id || !booking.scheduledAt) {
    return { error: "Booking not found." };
  }
  if (booking.status !== SessionStatus.CONFIRMED) {
    return { error: "Only confirmed meetings can be completed." };
  }
  if (booking.scheduledAt > new Date()) {
    return { error: "You can complete the meeting after its scheduled start time." };
  }
  if (!booking.stripePaymentIntentId || booking.paymentStatus !== "AUTHORIZED") {
    return { error: "This booking does not have an authorized payment to release." };
  }
  if (!isStripeConfigured()) {
    return { error: "Payments are not configured. Add the Stripe environment variables first." };
  }

  try {
    const stripe = getStripe();
    const paymentIntent = await stripe.paymentIntents.capture(booking.stripePaymentIntentId);

    if (paymentIntent.status !== "succeeded") {
      return { error: "Payment release is still processing. Please refresh shortly." };
    }

    const completedAt = new Date();
    await prisma.session.update({
      where: { id: booking.id },
      data: {
        status: "COMPLETED",
        completedAt,
        paymentStatus: "RELEASED",
        paymentReleasedAt: completedAt,
      },
    });

    await prisma.notification.create({
      data: {
        userId: booking.memberId,
        type: "PAYMENT_RELEASED",
        title: "Meeting completed",
        body: "Your meeting is complete and the payment has been released to the provider.",
        sessionId: booking.id,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/schedule");
    revalidatePath("/bookings");
    return { success: true };
  } catch (error) {
    console.error("Unable to complete booking", error);
    return { error: "We could not release this payment. Please try again." };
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
  if (!["PENDING", "CONFIRMED"].includes(booking.status)) {
    return { error: "This booking can no longer be cancelled." };
  }
  if (booking.scheduledAt <= new Date()) {
    return { error: "This booking has already started and cannot be cancelled here." };
  }

  try {
    if (
      booking.stripePaymentIntentId &&
      booking.paymentStatus === "AUTHORIZED" &&
      isStripeConfigured()
    ) {
      await getStripe().paymentIntents.cancel(booking.stripePaymentIntentId);
    }

    await prisma.$transaction([
      prisma.session.update({
        where: { id: booking.id },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
          paymentStatus:
            booking.paymentStatus === "AUTHORIZED" ? "REFUNDED" : booking.paymentStatus,
        },
      }),
      prisma.bookingSlot.deleteMany({ where: { sessionId: booking.id } }),
    ]);

    const recipientId =
      session.user.id === booking.memberId ? booking.providerId : booking.memberId;
    await prisma.notification.create({
      data: {
        userId: recipientId,
        type: "BOOKING_CANCELLED",
        title: "Meeting cancelled",
        body: "The scheduled meeting was cancelled.",
        sessionId: booking.id,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/schedule");
    revalidatePath("/bookings");
    return { success: true };
  } catch (error) {
    console.error("Unable to cancel booking", error);
    return { error: "We could not cancel this booking. Please try again." };
  }
}
