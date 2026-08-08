"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

/** Instant video/chat sessions are removed. Use createBookingAction instead. */
export async function createSessionAction() {
  return {
    error: "In-app calls and chat have been removed. Please arrange an in-person meeting from Discover.",
  };
}

export async function endSessionAction(sessionId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Not authenticated." };
  }

  const meeting = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!meeting) {
    return { error: "Meeting not found." };
  }

  if (
    session.user.id !== meeting.memberId &&
    session.user.id !== meeting.providerId
  ) {
    return { error: "You are not part of this meeting." };
  }

  try {
    await prisma.session.update({
      where: { id: sessionId },
      data: { status: "ENDED", endedAt: new Date() },
    });

    const recipientId =
      session.user.id === meeting.memberId ? meeting.providerId : meeting.memberId;

    await prisma.notification.create({
      data: {
        userId: recipientId,
        type: "SESSION_ENDED",
        title: "Meeting ended",
        body: `${session.user.name} marked the meeting as ended.`,
        sessionId,
      },
    });

    revalidatePath("/bookings");
    revalidatePath("/notifications");
    return { success: true };
  } catch (error) {
    console.error("endSession error:", error);
    return { error: "Failed to end meeting." };
  }
}

export async function getSessionAction(sessionId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Not authenticated." };
  }

  const meeting = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!meeting) {
    return { error: "Meeting not found." };
  }

  if (
    session.user.id !== meeting.memberId &&
    session.user.id !== meeting.providerId
  ) {
    return { error: "Access denied." };
  }

  const [member, provider] = await Promise.all([
    prisma.user.findUnique({
      where: { id: meeting.memberId },
      select: { id: true, name: true, image: true },
    }),
    prisma.user.findUnique({
      where: { id: meeting.providerId },
      select: { id: true, name: true, image: true },
    }),
  ]);

  // Only expose meeting details after payment is confirmed/authorized
  const canSeeDetails =
    meeting.paymentStatus === "AUTHORIZED" ||
    meeting.paymentStatus === "RELEASED" ||
    meeting.status === "CONFIRMED" ||
    meeting.status === "COMPLETED";

  return {
    success: true,
    session: {
      ...meeting,
      meetingDetails: canSeeDetails ? meeting.meetingDetails : null,
      member: member!,
      provider: provider!,
    },
  };
}

export async function getUserSessionsAction() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Not authenticated." };
  }

  const userId = session.user.id;
  const sessions = await prisma.session.findMany({
    where: {
      OR: [{ memberId: userId }, { providerId: userId }],
    },
    orderBy: { updatedAt: "desc" },
  });

  const enriched = await Promise.all(
    sessions.map(async (s) => {
      const [member, provider] = await Promise.all([
        prisma.user.findUnique({
          where: { id: s.memberId },
          select: { id: true, name: true, image: true },
        }),
        prisma.user.findUnique({
          where: { id: s.providerId },
          select: { id: true, name: true, image: true },
        }),
      ]);

      const otherUser = userId === s.memberId ? provider : member;
      return {
        ...s,
        member: member!,
        provider: provider!,
        otherUser: otherUser!,
      };
    })
  );

  return { success: true, sessions: enriched };
}
