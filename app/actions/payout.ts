"use server";

import { revalidatePath } from "next/cache";
import { AccessError, requireAdmin } from "@/lib/access";
import { prisma } from "@/lib/prisma";
import { BOOKING_CURRENCY } from "@/lib/money";

export async function markProviderPayoutPaidAction(input: {
  payoutId: string;
  notes?: string;
}) {
  try {
    const admin = await requireAdmin();
    const payout = await prisma.providerPayout.findUnique({
      where: { id: input.payoutId },
    });
    if (!payout) return { error: "Payout not found." };
    if (payout.status === "PAID") return { error: "This payout is already marked paid." };
    const booking = await prisma.session.findUnique({
      where: { id: payout.bookingId },
      select: { status: true, payoutEligibleAt: true },
    });
    if (!booking || booking.status !== "COMPLETED") {
      return { error: "Only completed meetings can be paid out." };
    }
    if (!booking.payoutEligibleAt || booking.payoutEligibleAt > new Date()) {
      return { error: "This payout is still in its 48-hour safety review window." };
    }

    const paidAt = new Date();
    const updated = await prisma.providerPayout.updateMany({
      where: { id: payout.id, status: { in: ["PENDING", "FAILED"] } },
      data: {
        status: "PAID",
        paidAt,
        paidBy: admin.id,
        notes: input.notes?.trim() || payout.notes,
      },
    });
    if (!updated.count) return { error: "Unable to update this payout." };

    await prisma.session.updateMany({
      where: { id: payout.bookingId },
      data: {
        paymentStatus: "RELEASED",
        paymentReleasedAt: paidAt,
      },
    });

    await prisma.notification.create({
      data: {
        userId: payout.providerId,
        type: "PAYMENT_RELEASED",
        title: "Payout recorded",
        body: `Connected recorded your payout of ${(payout.amountCents / 100).toFixed(2)} ${(payout.currency || BOOKING_CURRENCY).toUpperCase()}.`,
        sessionId: payout.bookingId,
      },
    });

    revalidatePath("/admin/payouts");
    revalidatePath("/admin/payments");
    revalidatePath("/admin");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    if (error instanceof AccessError) return { error: error.message };
    console.error("Unable to mark payout paid", error);
    return { error: "We could not mark this payout as paid." };
  }
}

export async function markProviderPayoutFailedAction(input: {
  payoutId: string;
  notes?: string;
}) {
  try {
    await requireAdmin();
    const payout = await prisma.providerPayout.findUnique({
      where: { id: input.payoutId },
    });
    if (!payout) return { error: "Payout not found." };
    if (payout.status === "PAID") {
      return { error: "Paid payouts cannot be marked failed." };
    }

    await prisma.providerPayout.update({
      where: { id: payout.id },
      data: {
        status: "FAILED",
        notes: input.notes?.trim() || payout.notes,
      },
    });

    revalidatePath("/admin/payouts");
    return { success: true };
  } catch (error) {
    if (error instanceof AccessError) return { error: error.message };
    console.error("Unable to mark payout failed", error);
    return { error: "We could not update this payout." };
  }
}
