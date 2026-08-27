/**
 * Cancellation / refund policy — server-side only.
 * Full refund when cancelling at least `fullRefundHours` before start.
 * Inside the window: partial refund at `lateCancelRefundPercent`.
 * Paid bookings use gateway refunds; unpaid bookings cancel without refund.
 */

export type RefundDecision = {
  eligible: boolean;
  reason: string;
  refundPercent: number;
  refundCents: number;
  mode: "gateway_refund" | "none";
};

export function hoursUntil(scheduledAt: Date, now = new Date()) {
  return (scheduledAt.getTime() - now.getTime()) / (1000 * 60 * 60);
}

export function decideCancellationRefund(input: {
  scheduledAt: Date;
  paymentStatus: string;
  totalAmountCents: number;
  fullRefundHours: number;
  lateCancelRefundPercent: number;
  now?: Date;
}): RefundDecision {
  const now = input.now ?? new Date();
  if (input.scheduledAt <= now) {
    return {
      eligible: false,
      reason: "This meeting has already started. Contact support for a dispute.",
      refundPercent: 0,
      refundCents: 0,
      mode: "none",
    };
  }

  const hours = hoursUntil(input.scheduledAt, now);
  const full = hours >= input.fullRefundHours;
  const refundPercent = full ? 100 : input.lateCancelRefundPercent;
  const refundCents = Math.floor((input.totalAmountCents * refundPercent) / 100);

  const paidStatuses = new Set(["PAID", "AUTHORIZED", "RELEASED"]);
  if (paidStatuses.has(input.paymentStatus)) {
    if (refundCents <= 0) {
      return {
        eligible: false,
        reason: "No refund is available under the current cancellation policy.",
        refundPercent: 0,
        refundCents: 0,
        mode: "none",
      };
    }
    return {
      eligible: true,
      reason: full
        ? "Full refund (cancelled with enough notice)."
        : `Partial refund (${refundPercent}%) under the late-cancellation policy.`,
      refundPercent,
      refundCents,
      mode: "gateway_refund",
    };
  }

  return {
    eligible: true,
    reason: "Booking can be cancelled. No payment to refund.",
    refundPercent: 0,
    refundCents: 0,
    mode: "none",
  };
}

export async function getCancellationPolicy() {
  const { getPlatformSettings } = await import("@/lib/platform");
  return getPlatformSettings();
}

/** Statuses that still occupy the provider's calendar. */
export const ACTIVE_BOOKING_STATUSES = [
  "PENDING",
  "PENDING_PAYMENT",
  "PAID",
  "CONFIRMED",
] as const;

export async function bookingOccupiesSlot(sessionId: string) {
  const { prisma } = await import("@/lib/prisma");
  const booking = await prisma.session.findUnique({
    where: { id: sessionId },
    select: { status: true },
  });
  if (!booking) return false;
  return (ACTIVE_BOOKING_STATUSES as readonly string[]).includes(booking.status);
}
