"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { AccessError, requireActiveUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { ReportSchema, ReviewSchema } from "@/lib/validations/moderation";
import { auth } from "@/lib/auth";
import { hasCapability } from "@/lib/capabilities";

export async function createReviewAction(input: {
  sessionId: string;
  rating: number;
  comment?: string;
}) {
  try {
    const sessionAuth = await auth();
    if (!sessionAuth?.user?.id) throw new AccessError("You must be signed in.", 401);

    const user = await requireActiveUser();
    if (
      !hasCapability(sessionAuth.user, "MEMBER") &&
      !hasCapability(sessionAuth.user, "PROVIDER") &&
      user.role !== "ADMIN"
    ) {
      return { error: "You do not have permission to leave a review." };
    }

    const rate = checkRateLimit(`review:${user.id}`, 8, 60 * 60 * 1000);
    if (!rate.allowed) return { error: "Please wait before submitting another review." };

    const parsed = ReviewSchema.safeParse(input);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Please check your review." };
    }

    const booking = await prisma.session.findUnique({ where: { id: parsed.data.sessionId } });
    if (!booking || booking.status !== "COMPLETED") {
      return { error: "You can only review a completed meeting." };
    }
    if (booking.memberId !== user.id && booking.providerId !== user.id) {
      return { error: "Only meeting participants can leave a review." };
    }

    const revieweeId =
      user.id === booking.memberId ? booking.providerId : booking.memberId;
    if (revieweeId === user.id) {
      return { error: "You cannot review yourself." };
    }

    await prisma.review.create({
      data: {
        sessionId: booking.id,
        memberId: booking.memberId,
        providerId: booking.providerId,
        reviewerId: user.id,
        revieweeId,
        rating: parsed.data.rating,
        comment: parsed.data.comment || null,
      },
    });
    revalidatePath("/dashboard");
    revalidatePath("/explore");
    revalidatePath(`/meetings/${booking.id}`);
    revalidatePath(`/people/${revieweeId}`);
    return { success: true };
  } catch (error) {
    if (error instanceof AccessError) return { error: error.message };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "You have already reviewed this meeting." };
    }
    console.error("Unable to create review", error);
    return { error: "We could not save your review. Please try again." };
  }
}

export async function createReportAction(input: {
  sessionId?: string;
  reportedUserId?: string;
  reason: string;
  description?: string;
  targetType?: "USER" | "BOOKING" | "BEHAVIOR" | "PAYMENT";
}) {
  try {
    const user = await requireActiveUser();
    const rate = checkRateLimit(`report:${user.id}`, 5, 60 * 60 * 1000);
    if (!rate.allowed) return { error: "Please wait before sending another report." };

    const parsed = ReportSchema.safeParse(input);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Please check your report." };
    }
    if (parsed.data.reportedUserId && parsed.data.reportedUserId === user.id) {
      return { error: "You cannot report yourself." };
    }

    if (parsed.data.reportedUserId) {
      const reportedUser = await prisma.user.findUnique({
        where: { id: parsed.data.reportedUserId },
      });
      if (!reportedUser) return { error: "The person you selected could not be found." };
    }

    if (parsed.data.sessionId) {
      const booking = await prisma.session.findUnique({
        where: { id: parsed.data.sessionId },
      });
      if (
        !booking ||
        (booking.memberId !== user.id &&
          booking.providerId !== user.id &&
          user.role !== "ADMIN")
      ) {
        return { error: "That report does not match one of your meetings." };
      }
      if (
        parsed.data.reportedUserId &&
        booking.memberId !== parsed.data.reportedUserId &&
        booking.providerId !== parsed.data.reportedUserId
      ) {
        return { error: "That person was not part of this meeting." };
      }
    }

    const report = await prisma.report.create({
      data: {
        sessionId: parsed.data.sessionId,
        reporterId: user.id,
        reportedUserId: parsed.data.reportedUserId,
        targetType: parsed.data.targetType ?? "USER",
        reason: parsed.data.reason,
        description: parsed.data.description || null,
      },
    });

    const admins = await prisma.user.findMany({
      where: { role: "ADMIN", accountStatus: "ACTIVE" },
      select: { id: true },
    });
    if (admins.length) {
      await prisma.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          type: "REPORT_SUBMITTED",
          title: "New safety report",
          body: `A user submitted a report that needs review. Reference: ${report.id}.`,
          sessionId: parsed.data.sessionId,
        })),
      });
    }

    return { success: true };
  } catch (error) {
    if (error instanceof AccessError) return { error: error.message };
    console.error("Unable to create report", error);
    return { error: "We could not send your report. Please try again." };
  }
}

export async function blockUserAction(blockedId: string) {
  try {
    const user = await requireActiveUser();
    if (blockedId === user.id) return { error: "You cannot block yourself." };

    const target = await prisma.user.findUnique({ where: { id: blockedId } });
    if (!target) return { error: "User not found." };

    await prisma.userBlock.upsert({
      where: {
        blockerId_blockedId: { blockerId: user.id, blockedId },
      },
      create: { blockerId: user.id, blockedId },
      update: {},
    });

    revalidatePath("/explore");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    if (error instanceof AccessError) return { error: error.message };
    console.error("Unable to block user", error);
    return { error: "We could not block that user." };
  }
}

export async function unblockUserAction(blockedId: string) {
  try {
    const user = await requireActiveUser();
    await prisma.userBlock.deleteMany({
      where: { blockerId: user.id, blockedId },
    });
    revalidatePath("/explore");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    if (error instanceof AccessError) return { error: error.message };
    return { error: "We could not unblock that user." };
  }
}
