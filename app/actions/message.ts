"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { BookingMessageSchema } from "@/lib/validations/booking";

const COORDINATION_STATUSES = new Set(["CONFIRMED", "PAID", "COMPLETED", "NO_SHOW", "DISPUTED"]);

export async function sendBookingMessageAction(input: { sessionId: string; body: string }) {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be signed in." };
  const parsed = BookingMessageSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check your message." };
  const rate = checkRateLimit(`booking-message:${session.user.id}`, 30, 60 * 60 * 1000);
  if (!rate.allowed) return { error: "Please wait before sending another message." };

  const booking = await prisma.session.findUnique({ where: { id: parsed.data.sessionId } });
  if (!booking || !COORDINATION_STATUSES.has(booking.status) || booking.paymentStatus === "PENDING") {
    return { error: "Messages open after a booking is confirmed." };
  }
  if (booking.memberId !== session.user.id && booking.providerId !== session.user.id) {
    return { error: "Only booking participants can use this conversation." };
  }
  const recipientId = booking.memberId === session.user.id ? booking.providerId : booking.memberId;
  const message = await prisma.bookingMessage.create({
    data: { sessionId: booking.id, senderId: session.user.id, body: parsed.data.body },
  });
  await prisma.notification.create({
    data: {
      userId: recipientId,
      type: "BOOKING_MESSAGE",
      title: "New booking message",
      body: `You have a new message about ${booking.meetingRef}.`,
      sessionId: booking.id,
    },
  });
  revalidatePath(`/meetings/${booking.id}`);
  revalidatePath("/notifications");
  return { success: true, message: { id: message.id, body: message.body, createdAt: message.createdAt.toISOString() } };
}
