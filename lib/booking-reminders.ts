import { prisma } from "@/lib/prisma";

/** Queue in-app reminders during the 24 hours before a confirmed physical meeting. */
export async function sendUpcomingMeetingReminders() {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const candidates = await prisma.session.findMany({
    where: {
      status: { in: ["CONFIRMED", "PAID"] },
      paymentStatus: { in: ["PAID", "AUTHORIZED"] },
      scheduledAt: { gte: now, lte: tomorrow },
      lastReminderAt: null,
    },
    select: { id: true, memberId: true, providerId: true, meetingRef: true, scheduledAt: true },
    take: 100,
  });

  let sent = 0;
  for (const booking of candidates) {
    const claimed = await prisma.session.updateMany({
      where: { id: booking.id, lastReminderAt: null },
      data: { lastReminderAt: now },
    });
    if (!claimed.count) continue;
    sent += 1;
    const when = booking.scheduledAt?.toLocaleString() ?? "your scheduled time";
    await prisma.notification.createMany({
      data: [
        { userId: booking.memberId, type: "MEETING_REMINDER", title: "Meeting reminder", body: `${booking.meetingRef} is scheduled for ${when}. Check the venue and plan to meet safely.`, sessionId: booking.id },
        { userId: booking.providerId, type: "MEETING_REMINDER", title: "Meeting reminder", body: `${booking.meetingRef} is scheduled for ${when}. Check the venue and plan to meet safely.`, sessionId: booking.id },
      ],
    });
  }
  return { sent };
}
