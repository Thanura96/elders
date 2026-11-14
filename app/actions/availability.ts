"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isProvider } from "@/lib/capabilities";
import {
  AvailabilityExceptionSchema,
  ProviderAvailabilitySchema,
} from "@/lib/validations/booking";
import { hmToMinutes } from "@/lib/availability";
import { syncProviderPublication } from "@/lib/provider-readiness";

async function requireProvider() {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Only people offering meetings can manage availability." } as const;
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, capabilities: true, accountStatus: true },
  });
  if (!user || user.accountStatus !== "ACTIVE" || !isProvider(user)) {
    return { error: "Only people offering meetings can manage availability." } as const;
  }
  return { user } as const;
}

function revalidateAvailability(providerId: string) {
  revalidatePath("/schedule");
  revalidatePath("/dashboard");
  revalidatePath("/offer");
  revalidatePath("/explore");
  revalidatePath(`/people/${providerId}`);
}

export async function listMyAvailabilityAction() {
  const current = await requireProvider();
  if ("error" in current) return { error: current.error };
  const rows = await prisma.providerAvailability.findMany({
    where: { providerId: current.user.id },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });
  return { success: true as const, availability: rows };
}

export async function createAvailabilityAction(input: {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  timezone?: string;
  active?: boolean;
}) {
  const current = await requireProvider();
  if ("error" in current) return { error: current.error };
  const parsed = ProviderAvailabilitySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid availability." };
  }

  const startMin = hmToMinutes(parsed.data.startTime);
  const endMin = hmToMinutes(parsed.data.endTime);
  if (startMin === null || endMin === null || endMin - startMin < 30) {
    return { error: "Availability windows must be at least 30 minutes." };
  }

  const timezone = parsed.data.timezone || "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format();
  } catch {
    return { error: "Use a valid timezone, for example Asia/Colombo." };
  }

  const existing = await prisma.providerAvailability.findMany({
    where: {
      providerId: current.user.id,
      dayOfWeek: parsed.data.dayOfWeek,
      active: true,
    },
  });
  for (const row of existing) {
    const a = hmToMinutes(row.startTime);
    const b = hmToMinutes(row.endTime);
    if (a !== null && b !== null && startMin < b && a < endMin) {
      return { error: "This window overlaps another availability window that day." };
    }
  }

  const row = await prisma.providerAvailability.create({
    data: {
      providerId: current.user.id,
      dayOfWeek: parsed.data.dayOfWeek,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      timezone,
      active: parsed.data.active ?? true,
    },
  });
  await prisma.user.update({ where: { id: current.user.id }, data: { timezone } });
  await syncProviderPublication(current.user.id);
  revalidateAvailability(current.user.id);
  return { success: true as const, availability: row };
}

export async function updateAvailabilityAction(
  id: string,
  input: {
    dayOfWeek?: number;
    startTime?: string;
    endTime?: string;
    timezone?: string;
    active?: boolean;
  }
) {
  const current = await requireProvider();
  if ("error" in current) return { error: current.error };
  const existing = await prisma.providerAvailability.findFirst({
    where: { id, providerId: current.user.id },
  });
  if (!existing) return { error: "Availability window not found." };

  const merged = {
    dayOfWeek: input.dayOfWeek ?? existing.dayOfWeek,
    startTime: input.startTime ?? existing.startTime,
    endTime: input.endTime ?? existing.endTime,
    timezone: input.timezone ?? existing.timezone,
    active: input.active ?? existing.active,
  };
  const parsed = ProviderAvailabilitySchema.safeParse(merged);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid availability." };
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: parsed.data.timezone }).format();
  } catch {
    return { error: "Use a valid timezone, for example Asia/Colombo." };
  }
  const row = await prisma.providerAvailability.update({ where: { id }, data: parsed.data });
  await syncProviderPublication(current.user.id);
  revalidateAvailability(current.user.id);
  return { success: true as const, availability: row };
}

export async function deleteAvailabilityAction(id: string) {
  const current = await requireProvider();
  if ("error" in current) return { error: current.error };
  const existing = await prisma.providerAvailability.findFirst({
    where: { id, providerId: current.user.id },
  });
  if (!existing) return { error: "Availability window not found." };
  await prisma.providerAvailability.delete({ where: { id: existing.id } });
  await syncProviderPublication(current.user.id);
  revalidateAvailability(current.user.id);
  return { success: true as const };
}

export async function toggleAvailabilityAction(id: string, active: boolean) {
  return updateAvailabilityAction(id, { active });
}

export async function createAvailabilityExceptionAction(input: { dateYmd: string; note?: string }) {
  const current = await requireProvider();
  if ("error" in current) return { error: current.error };
  const parsed = AvailabilityExceptionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Choose a valid unavailable date." };
  }
  const parsedDate = new Date(`${parsed.data.dateYmd}T12:00:00Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsed.data.dateYmd < new Date().toISOString().slice(0, 10)) {
    return { error: "Choose today or a future date." };
  }
  const exception = await prisma.availabilityException.upsert({
    where: { providerId_dateYmd: { providerId: current.user.id, dateYmd: parsed.data.dateYmd } },
    create: { providerId: current.user.id, dateYmd: parsed.data.dateYmd, note: parsed.data.note || null },
    update: { note: parsed.data.note || null },
  });
  revalidateAvailability(current.user.id);
  return { success: true as const, exception };
}

export async function deleteAvailabilityExceptionAction(id: string) {
  const current = await requireProvider();
  if ("error" in current) return { error: current.error };
  const exception = await prisma.availabilityException.findFirst({
    where: { id, providerId: current.user.id },
    select: { id: true },
  });
  if (!exception) return { error: "Unavailable date not found." };
  await prisma.availabilityException.delete({ where: { id: exception.id } });
  revalidateAvailability(current.user.id);
  return { success: true as const };
}
