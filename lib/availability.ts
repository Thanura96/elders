/**
 * Provider availability + overlap checks (server-side booking engine).
 */

import { prisma } from "@/lib/prisma";
import { ACTIVE_BOOKING_STATUSES } from "@/lib/booking-policy";
import { releaseExpiredPaymentHolds } from "@/lib/booking-holds";

export const ALLOWED_DURATIONS = [30, 45, 60, 90, 120] as const;
export type AllowedDuration = (typeof ALLOWED_DURATIONS)[number];

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseHm(value: string): { hours: number; minutes: number } | null {
  const m = TIME_RE.exec(value);
  if (!m) return null;
  return { hours: Number(m[1]), minutes: Number(m[2]) };
}

export function hmToMinutes(value: string): number | null {
  const p = parseHm(value);
  if (!p) return null;
  return p.hours * 60 + p.minutes;
}

/** Convert a calendar date + HH:mm in a timezone to a UTC Date (best-effort via Intl). */
export function zonedDateTimeToUtc(
  dateYmd: string,
  hm: string,
  timeZone: string
): Date | null {
  const parsed = parseHm(hm);
  if (!parsed) return null;
  const [y, mo, d] = dateYmd.split("-").map(Number);
  if (!y || !mo || !d) return null;

  // Iterate to find UTC instant whose wall clock in `timeZone` matches.
  const guess = Date.UTC(y, mo - 1, d, parsed.hours, parsed.minutes, 0);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  for (let offsetMin = -14 * 60; offsetMin <= 14 * 60; offsetMin += 15) {
    const candidate = new Date(guess - offsetMin * 60_000);
    const parts = Object.fromEntries(
      formatter.formatToParts(candidate).map((p) => [p.type, p.value])
    );
    const cy = Number(parts.year);
    const cmo = Number(parts.month);
    const cd = Number(parts.day);
    const ch = Number(parts.hour);
    const cmi = Number(parts.minute);
    if (cy === y && cmo === mo && cd === d && ch === parsed.hours && cmi === parsed.minutes) {
      return candidate;
    }
  }
  // Fallback: treat as UTC wall clock
  return new Date(Date.UTC(y, mo - 1, d, parsed.hours, parsed.minutes, 0));
}

export function getZonedDayOfWeek(date: Date, timeZone: string): number {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(date);
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[weekday] ?? date.getUTCDay();
}

export function getZonedHm(date: Date, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  );
  return `${parts.hour}:${parts.minute}`;
}

export function getZonedYmd(date: Date, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function rangesOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export async function findOverlappingBookings(input: {
  providerId: string;
  start: Date;
  end: Date;
  excludeSessionId?: string;
}) {
  const candidates = await prisma.session.findMany({
    where: {
      providerId: input.providerId,
      status: { in: [...ACTIVE_BOOKING_STATUSES] },
      scheduledAt: { lt: input.end },
      ...(input.excludeSessionId ? { id: { not: input.excludeSessionId } } : {}),
    },
    select: {
      id: true,
      scheduledAt: true,
      endsAt: true,
      durationMinutes: true,
    },
  });

  return candidates.filter((b) => {
    if (!b.scheduledAt) return false;
    const bEnd =
      b.endsAt ??
      new Date(b.scheduledAt.getTime() + (b.durationMinutes ?? 60) * 60_000);
    return rangesOverlap(input.start, input.end, b.scheduledAt, bEnd);
  });
}

export async function isWithinProviderAvailability(input: {
  providerId: string;
  start: Date;
  end: Date;
  bufferMinutes?: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const windows = await prisma.providerAvailability.findMany({
    where: { providerId: input.providerId, active: true },
  });

  if (windows.length === 0) {
    return {
      ok: false,
      error: "This provider has not set weekly availability yet.",
    };
  }

  const timezone = windows[0]!.timezone;
  const dateYmd = getZonedYmd(input.start, timezone);
  const exception = await prisma.availabilityException.findUnique({
    where: { providerId_dateYmd: { providerId: input.providerId, dateYmd } },
    select: { id: true },
  });
  if (exception) {
    return { ok: false, error: "This person is unavailable on that date." };
  }

  const endWithBuffer = new Date(
    input.end.getTime() + (input.bufferMinutes ?? 0) * 60_000
  );

  // Group by timezone — typically one TZ per provider
  for (const window of windows) {
    const day = getZonedDayOfWeek(input.start, window.timezone);
    if (day !== window.dayOfWeek) continue;

    const startHm = getZonedHm(input.start, window.timezone);
    const endHm = getZonedHm(endWithBuffer, window.timezone);
    const startMin = hmToMinutes(startHm);
    const endMin = hmToMinutes(endHm);
    const winStart = hmToMinutes(window.startTime);
    const winEnd = hmToMinutes(window.endTime);
    if (
      startMin === null ||
      endMin === null ||
      winStart === null ||
      winEnd === null
    ) {
      continue;
    }
    // Meeting must stay on the same local calendar day and inside the window.
    if (endMin <= startMin) {
      return { ok: false, error: "Meetings cannot cross midnight in the provider timezone." };
    }
    if (startMin >= winStart && endMin <= winEnd) {
      return { ok: true };
    }
  }

  return {
    ok: false,
    error: "That time is outside the provider's availability.",
  };
}

export async function assertBookableSlot(input: {
  providerId: string;
  start: Date;
  durationMinutes: number;
  excludeSessionId?: string;
}): Promise<
  { ok: true; end: Date; bufferMinutes: number; reservedUntil: Date }
  | { ok: false; error: string }
> {
  if (!ALLOWED_DURATIONS.includes(input.durationMinutes as AllowedDuration)) {
    return { ok: false, error: "Choose a valid meeting duration." };
  }
  if (input.start.getTime() <= Date.now()) {
    return { ok: false, error: "Please choose a time in the future." };
  }

  const end = new Date(input.start.getTime() + input.durationMinutes * 60_000);
  const providerSettings = await prisma.user.findUnique({
    where: { id: input.providerId },
    select: {
      providerMinimumNoticeHours: true,
      providerMaxBookingDays: true,
      providerBufferMinutes: true,
    },
  });
  if (!providerSettings) return { ok: false, error: "This person is no longer available." };
  const minimumNoticeHours = Math.max(0, providerSettings.providerMinimumNoticeHours ?? 0);
  const maxBookingDays = Math.max(1, providerSettings.providerMaxBookingDays ?? 60);
  const bufferMinutes = Math.max(0, providerSettings.providerBufferMinutes ?? 0);
  const earliest = Date.now() + minimumNoticeHours * 60 * 60 * 1000;
  if (input.start.getTime() < earliest) {
    return {
      ok: false,
      error:
        minimumNoticeHours === 1
          ? "This person needs at least 1 hour of notice."
          : `This person needs at least ${minimumNoticeHours} hours of notice.`,
    };
  }
  const latest = new Date();
  latest.setUTCDate(latest.getUTCDate() + maxBookingDays);
  if (input.start > latest) {
    return { ok: false, error: `This person accepts bookings up to ${maxBookingDays} days ahead.` };
  }
  const availability = await isWithinProviderAvailability({
    providerId: input.providerId,
    start: input.start,
    end,
    bufferMinutes,
  });
  if (!availability.ok) return availability;

  const overlaps = await findOverlappingBookings({
    providerId: input.providerId,
    start: input.start,
    end,
    excludeSessionId: input.excludeSessionId,
  });
  if (overlaps.length > 0) {
    return { ok: false, error: "That time overlaps an existing booking." };
  }

  // Also check discrete occupancy ticks (race-safe unique index target).
  const { occupancyTicks } = await import("@/lib/booking-slots");
  const ticks = occupancyTicks(input.start, input.durationMinutes + bufferMinutes);
  const taken = await prisma.bookingSlot.findFirst({
    where: {
      providerId: input.providerId,
      scheduledAt: { in: ticks },
      ...(input.excludeSessionId ? { sessionId: { not: input.excludeSessionId } } : {}),
    },
    select: { id: true },
  });
  if (taken) {
    return { ok: false, error: "That time overlaps an existing booking." };
  }

  return {
    ok: true,
    end,
    bufferMinutes,
    reservedUntil: new Date(end.getTime() + bufferMinutes * 60_000),
  };
}

/** Build open start times for a provider on a given YYYY-MM-DD (provider TZ). */
export async function listOpenSlotsForDate(input: {
  providerId: string;
  dateYmd: string;
  durationMinutes: number;
}): Promise<{ timezone: string; slots: string[] }> {
  await releaseExpiredPaymentHolds({ providerId: input.providerId });
  const windows = await prisma.providerAvailability.findMany({
    where: { providerId: input.providerId, active: true },
  });
  if (windows.length === 0) return { timezone: "UTC", slots: [] };

  const timezone = windows[0]!.timezone;
  const dayProbe = zonedDateTimeToUtc(input.dateYmd, "12:00", timezone);
  if (!dayProbe) return { timezone, slots: [] };
  const dayOfWeek = getZonedDayOfWeek(dayProbe, timezone);
  const dayWindows = windows.filter((w) => w.dayOfWeek === dayOfWeek);
  if (dayWindows.length === 0) return { timezone, slots: [] };

  const open: string[] = [];
  const slotStep = 15;

  for (const window of dayWindows) {
    const startMin = hmToMinutes(window.startTime);
    const endMin = hmToMinutes(window.endTime);
    if (startMin === null || endMin === null || endMin <= startMin) continue;

    for (let m = startMin; m + input.durationMinutes <= endMin; m += slotStep) {
      const hh = String(Math.floor(m / 60)).padStart(2, "0");
      const mm = String(m % 60).padStart(2, "0");
      const start = zonedDateTimeToUtc(input.dateYmd, `${hh}:${mm}`, timezone);
      if (!start) continue;
      const check = await assertBookableSlot({
        providerId: input.providerId,
        start,
        durationMinutes: input.durationMinutes,
      });
      if (check.ok) {
        open.push(start.toISOString());
      }
    }
  }

  return { timezone, slots: open };
}
