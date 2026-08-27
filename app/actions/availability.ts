"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isProvider } from "@/lib/capabilities";
import { ProviderAvailabilitySchema } from "@/lib/validations/booking";
import { hmToMinutes } from "@/lib/availability";

export async function listMyAvailabilityAction() {
  const session = await auth();
  if (!session?.user?.id || !isProvider(session.user)) {
    return { error: "Only providers can manage availability." };
  }
  const rows = await prisma.providerAvailability.findMany({
    where: { providerId: session.user.id },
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
  const session = await auth();
  if (!session?.user?.id || !isProvider(session.user)) {
    return { error: "Only providers can manage availability." };
  }

  const parsed = ProviderAvailabilitySchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid availability." };
  }

  const startMin = hmToMinutes(parsed.data.startTime);
  const endMin = hmToMinutes(parsed.data.endTime);
  if (startMin === null || endMin === null || endMin - startMin < 30) {
    return { error: "Availability windows must be at least 30 minutes." };
  }

  const existing = await prisma.providerAvailability.findMany({
    where: {
      providerId: session.user.id,
      dayOfWeek: parsed.data.dayOfWeek,
      active: true,
    },
  });
  for (const row of existing) {
    const a = hmToMinutes(row.startTime);
    const b = hmToMinutes(row.endTime);
    if (a === null || b === null) continue;
    if (startMin < b && a < endMin) {
      return { error: "This window overlaps another availability window that day." };
    }
  }

  const timezone = parsed.data.timezone || "UTC";
  const row = await prisma.providerAvailability.create({
    data: {
      providerId: session.user.id,
      dayOfWeek: parsed.data.dayOfWeek,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      timezone,
      active: parsed.data.active ?? true,
    },
  });

  await prisma.user.update({
    where: { id: session.user.id },
    data: { timezone },
  });

  revalidatePath("/schedule");
  revalidatePath("/dashboard");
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
  const session = await auth();
  if (!session?.user?.id || !isProvider(session.user)) {
    return { error: "Only providers can manage availability." };
  }

  const existing = await prisma.providerAvailability.findFirst({
    where: { id, providerId: session.user.id },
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
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid availability." };
  }

  const row = await prisma.providerAvailability.update({
    where: { id },
    data: parsed.data,
  });

  revalidatePath("/schedule");
  revalidatePath("/dashboard");
  return { success: true as const, availability: row };
}

export async function deleteAvailabilityAction(id: string) {
  const session = await auth();
  if (!session?.user?.id || !isProvider(session.user)) {
    return { error: "Only providers can manage availability." };
  }

  const existing = await prisma.providerAvailability.findFirst({
    where: { id, providerId: session.user.id },
  });
  if (!existing) return { error: "Availability window not found." };

  await prisma.providerAvailability.delete({ where: { id } });
  revalidatePath("/schedule");
  revalidatePath("/dashboard");
  return { success: true as const };
}

export async function toggleAvailabilityAction(id: string, active: boolean) {
  return updateAvailabilityAction(id, { active });
}
