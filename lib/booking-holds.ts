import { prisma } from "@/lib/prisma";

/** A short, explicit checkout reservation prevents abandoned payments blocking a calendar. */
export const PAYMENT_HOLD_MINUTES = 20;

export function paymentHoldExpiresAt(now = new Date()) {
  return new Date(now.getTime() + PAYMENT_HOLD_MINUTES * 60_000);
}

/**
 * Releases reservations whose payment window elapsed. This is safe to call from
 * request paths and from a scheduled job: each booking is atomically claimed
 * before its slots are deleted.
 */
export async function releaseExpiredPaymentHolds(input: { providerId?: string } = {}) {
  const now = new Date();
  const expired = await prisma.session.findMany({
    where: {
      ...(input.providerId ? { providerId: input.providerId } : {}),
      status: { in: ["PENDING", "PENDING_PAYMENT"] },
      paymentExpiresAt: { lte: now },
    },
    select: { id: true, memberId: true, providerId: true, meetingRef: true },
    take: 100,
  });

  let released = 0;
  for (const booking of expired) {
    const claimed = await prisma.session.updateMany({
      where: {
        id: booking.id,
        status: { in: ["PENDING", "PENDING_PAYMENT"] },
        paymentExpiresAt: { lte: now },
      },
      data: {
        status: "CANCELLED",
        paymentStatus: "FAILED",
        cancelledAt: now,
      },
    });
    if (!claimed.count) continue;

    released += 1;
    await prisma.bookingSlot.deleteMany({ where: { sessionId: booking.id } });
    await prisma.notification.createMany({
      data: [
        {
          userId: booking.memberId,
          type: "PAYMENT_EXPIRED",
          title: "Payment window expired",
          body: `We released ${booking.meetingRef} because payment was not confirmed in time. You can choose another available time.`,
          sessionId: booking.id,
        },
        {
          userId: booking.providerId,
          type: "PAYMENT_EXPIRED",
          title: "Unpaid time released",
          body: `${booking.meetingRef} was not paid in time, so the time is available again.`,
          sessionId: booking.id,
        },
      ],
    });
  }

  return { released };
}

export function isPaymentHoldExpired(paymentExpiresAt: Date | null | undefined, now = new Date()) {
  return Boolean(paymentExpiresAt && paymentExpiresAt <= now);
}
