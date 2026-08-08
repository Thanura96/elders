"use server";

import { revalidatePath } from "next/cache";
import { AccessError, requireAdmin } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { AccountStatusSchema, ReportResolutionSchema } from "@/lib/validations/moderation";

export async function updateUserAccountStatusAction(userId: string, accountStatus: string) {
  try {
    const admin = await requireAdmin();
    const parsed = AccountStatusSchema.safeParse(accountStatus);
    if (!parsed.success) return { error: "Choose a valid account status." };
    if (admin.id === userId) return { error: "Administrators cannot change their own account status." };

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) return { error: "User not found." };
    if (target.role === "ADMIN") return { error: "Administrator accounts cannot be changed here." };

    const now = new Date();
    await prisma.user.update({
      where: { id: userId },
      data: {
        accountStatus: parsed.data,
        suspendedAt: parsed.data === "SUSPENDED" ? now : null,
        bannedAt: parsed.data === "BANNED" ? now : null,
      },
    });
    revalidatePath("/admin/users");
    revalidatePath("/admin");
    return { success: true };
  } catch (error) {
    if (error instanceof AccessError) return { error: error.message };
    console.error("Unable to update account status", error);
    return { error: "We could not update this account." };
  }
}

export async function resolveReportAction(reportId: string, status: string) {
  try {
    const admin = await requireAdmin();
    const parsed = ReportResolutionSchema.safeParse(status);
    if (!parsed.success) return { error: "Choose a valid report outcome." };

    const report = await prisma.report.findUnique({ where: { id: reportId } });
    if (!report) return { error: "Report not found." };
    if (report.status !== "OPEN") return { error: "This report has already been reviewed." };

    await prisma.report.update({
      where: { id: report.id },
      data: { status: parsed.data, resolvedAt: new Date(), resolvedById: admin.id },
    });
    await prisma.notification.create({
      data: {
        userId: report.reporterId,
        type: "REPORT_RESOLVED",
        title: "Your safety report was reviewed",
        body: "Thank you for helping us keep Connected respectful and safe.",
        sessionId: report.sessionId,
      },
    });
    revalidatePath("/admin/reports");
    revalidatePath("/admin");
    return { success: true };
  } catch (error) {
    if (error instanceof AccessError) return { error: error.message };
    console.error("Unable to resolve report", error);
    return { error: "We could not resolve this report." };
  }
}
