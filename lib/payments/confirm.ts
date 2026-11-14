import { prisma } from "@/lib/prisma";
import { BOOKING_CURRENCY } from "@/lib/money";
import { recordPaymentEvent } from "@/lib/payments/ledger";
import type { PaymentProviderName, VerifyPaymentResult } from "@/lib/payments/types";
import { isPaymentHoldExpired } from "@/lib/booking-holds";

/**
 * Confirm a booking after server-side payment verification.
 * Never call this from client success redirects alone.
 */
export async function confirmBookingFromVerifiedPayment(input: {
  bookingId: string;
  orderId: string;
  verification: VerifyPaymentResult;
  provider: PaymentProviderName;
}) {
  const { bookingId, orderId, verification, provider } = input;
  if (!verification.ok || verification.status !== "SUCCEEDED") {
    return { confirmed: false as const, reason: "Payment not successful." };
  }

  const booking = await prisma.session.findUnique({ where: { id: bookingId } });
  if (!booking) return { confirmed: false as const, reason: "Booking not found." };

  if (booking.paymentOrderId && booking.paymentOrderId !== orderId && booking.paymentOrderId !== verification.orderId) {
    return { confirmed: false as const, reason: "Order id mismatch." };
  }

  const expected =
    booking.totalAmountCents ??
    booking.priceCents ??
    (booking.price ? Math.round(booking.price * 100) : 0);
  if (expected > 0 && verification.amountCents > 0 && verification.amountCents !== expected) {
    console.error("Payment amount mismatch", {
      bookingId,
      expected,
      received: verification.amountCents,
    });
    return { confirmed: false as const, reason: "Payment amount mismatch." };
  }

  const currency = (verification.currency || booking.currency || BOOKING_CURRENCY).toLowerCase();
  const { created } = await recordPaymentEvent({
    gatewayEventId: verification.eventId,
    bookingId: booking.id,
    provider,
    orderId: verification.orderId || orderId,
    externalId: verification.externalId,
    amountCents: verification.amountCents || expected,
    currency,
    status: "SUCCEEDED",
    rawType: "payment.verified",
  });
  if (!created) {
    // The unique, string-only Mongo index claimed this event in another request.
    // Confirm it belongs to this booking before allowing a retry to resume a
    // partially completed webhook (for example, if the first request stopped
    // after writing the ledger row but before updating the booking).
    const recordedEvent = await prisma.paymentTransaction.findFirst({
      where: { gatewayEventId: verification.eventId },
      select: { bookingId: true },
    });
    if (recordedEvent?.bookingId !== booking.id) {
      return {
        confirmed: booking.status === "CONFIRMED",
        duplicate: true as const,
        reason: "Payment was already recorded for review.",
      };
    }
  }

  if (isPaymentHoldExpired(booking.paymentExpiresAt)) {
    await prisma.notification.createMany({
      data: [
        {
          userId: booking.memberId,
          type: "PAYMENT_EXPIRED",
          title: "Payment needs support review",
          body: `Payment for ${booking.meetingRef} arrived after its time reservation expired. Please contact Connected support before making another booking.`,
          sessionId: booking.id,
        },
        {
          userId: booking.providerId,
          type: "PAYMENT_EXPIRED",
          title: "Late payment needs review",
          body: `A payment for ${booking.meetingRef} arrived after the reservation expired. Connected will review it before confirming anything.`,
          sessionId: booking.id,
        },
      ],
    });
    return { confirmed: false as const, expired: true as const, reason: "Payment arrived after the reservation expired." };
  }

  const confirmedAt = new Date();
  const changed = await prisma.session.updateMany({
    where: {
      id: booking.id,
      status: { in: ["PENDING", "PENDING_PAYMENT"] },
    },
    data: {
      status: "CONFIRMED",
      paymentStatus: "PAID",
      paymentProvider: provider,
      paymentOrderId: verification.orderId || orderId,
      paymentExternalId: verification.externalId,
      paymentAuthorizedAt: confirmedAt,
      confirmedAt,
      paymentExpiresAt: null,
    },
  });

  if (changed.count) {
    await prisma.notification.createMany({
      data: [
        {
          userId: booking.memberId,
          type: "BOOKING_CONFIRMED",
          title: "Your meeting is confirmed",
          body: `Payment received. Meeting ${booking.meetingRef} is confirmed. Open Meeting Details for the venue.`,
          sessionId: booking.id,
        },
        {
          userId: booking.providerId,
          type: "BOOKING_CONFIRMED",
          title: "New paid meeting confirmed",
          body: `Payment received for ${booking.meetingRef}.`,
          sessionId: booking.id,
        },
        {
          userId: booking.memberId,
          type: "PAYMENT_SUCCESSFUL",
          title: "Payment successful",
          body: `Your payment for ${booking.meetingRef} was successful.`,
          sessionId: booking.id,
        },
      ],
    });
  }

  return { confirmed: true as const, duplicate: !created };
}
