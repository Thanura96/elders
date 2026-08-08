"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { AccessError, requireActiveUser } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { ReportSchema, ReviewSchema } from "@/lib/validations/moderation";

export async function createReviewAction(input: { sessionId: string; rating: number; comment?: string }) {
  try {
    const user = await requireActiveUser(["MEMBER"]);
    const rate = checkRateLimit(`review:${user.id}`, 8, 60 * 60 * 1000);
    if (!rate.allowed) return { error: "Please wait before submitting another review." };

    const parsed = ReviewSchema.safeParse(input);
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check your review." };

    const session = await prisma.session.findUnique({ where: { id: parsed.data.sessionId } });
    if (!session || session.memberId !== user.id || session.status !== "COMPLETED") {
      return { error: "You can only review a completed session that you attended." };
    }

    await prisma.review.create({
      data: {
        sessionId: session.id,
        memberId: user.id,
        providerId: session.providerId,
        rating: parsed.data.rating,
        comment: parsed.data.comment || null,
      },
    });
    revalidatePath("/dashboard");
    revalidatePath("/explore");
    return { success: true };
  } catch (error) {
    if (error instanceof AccessError) return { error: error.message };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: "You have already reviewed this session." };
    }
    console.error("Unable to create review", error);
    return { error: "We could not save your review. Please try again." };
  }
}

export async function createReportAction(input: {
  sessionId: string;
  reportedUserId: string;
  reason: string;
}) {
  try {
    const user = await requireActiveUser();
    const rate = checkRateLimit(`report:${user.id}`, 5, 60 * 60 * 1000);
    if (!rate.allowed) return { error: "Please wait before sending another report." };

    const parsed = ReportSchema.safeParse(input);
    if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check your report." };
    if (parsed.data.reportedUserId === user.id) return { error: "You cannot report yourself." };

    const reportedUser = await prisma.user.findUnique({ where: { id: parsed.data.reportedUserId } });
    if (!reportedUser) return { error: "The member you selected could not be found." };

    const session = await prisma.session.findUnique({ where: { id: parsed.data.sessionId } });
    if (
      !session ||
      (session.memberId !== user.id && session.providerId !== user.id) ||
      (session.memberId !== parsed.data.reportedUserId && session.providerId !== parsed.data.reportedUserId)
    ) {
      return { error: "That report does not match one of your sessions." };
    }

    const report = await prisma.report.create({
      data: {
        sessionId: parsed.data.sessionId,
        reporterId: user.id,
        reportedUserId: parsed.data.reportedUserId,
        reason: parsed.data.reason,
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
          body: `A member submitted a report that needs review. Reference: ${report.id}.`,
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
