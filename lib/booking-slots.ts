/** Discrete calendar ticks used to prevent overlapping bookings under concurrency. */

export const SLOT_STEP_MINUTES = 15;

/**
 * Returns start timestamps for every step interval covered by [start, start+duration).
 * Example: 10:00 for 60m → 10:00, 10:15, 10:30, 10:45
 */
export function occupancyTicks(start: Date, durationMinutes: number, step = SLOT_STEP_MINUTES): Date[] {
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) return [];
  if (!Number.isFinite(step) || step <= 0) return [];
  const ticks: Date[] = [];
  const endMs = start.getTime() + durationMinutes * 60_000;
  for (let t = start.getTime(); t < endMs; t += step * 60_000) {
    ticks.push(new Date(t));
  }
  return ticks;
}

export function rangesOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}
