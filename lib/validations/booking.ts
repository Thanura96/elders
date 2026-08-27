import { z } from "zod";
import { ALLOWED_DURATIONS } from "@/lib/availability";

export const SESSION_SLOT_MINUTES = [0, 15, 30, 45] as const;
export const MAX_BOOKING_WINDOW_DAYS = 60;

export const ProviderPriceSchema = z.object({
  pricePerSession: z.coerce
    .number()
    .min(100, "Set a meeting price of at least LKR 100.")
    .max(500_000, "Set a meeting price below LKR 500,000."),
});

export const CreateBookingSchema = z.object({
  providerId: z.string().min(1, "Please choose a person to meet."),
  topic: z.string().trim().min(1, "Please choose a topic.").max(120),
  scheduledAt: z.string().datetime({ message: "Please choose a valid date and time." }),
  durationMinutes: z.coerce
    .number()
    .refine((v) => (ALLOWED_DURATIONS as readonly number[]).includes(v), {
      message: "Choose a valid meeting duration.",
    }),
  meetingLocationId: z.string().min(1, "Please choose a meeting location."),
});

export const AvailabilityQuerySchema = z.object({
  providerId: z.string().min(1, "Provider is required."),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date."),
  durationMinutes: z.coerce
    .number()
    .optional()
    .refine((v) => v === undefined || (ALLOWED_DURATIONS as readonly number[]).includes(v), {
      message: "Choose a valid meeting duration.",
    }),
});

export const ProviderAvailabilitySchema = z
  .object({
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Use HH:mm format."),
    endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Use HH:mm format."),
    timezone: z.string().trim().min(1).max(80).default("UTC"),
    active: z.boolean().optional().default(true),
  })
  .refine((v) => v.startTime < v.endTime, {
    message: "End time must be after start time.",
    path: ["endTime"],
  });

export const PaymentIntentSchema = z.object({
  sessionId: z.string().min(1),
});

export function validateBookingTime(scheduledAt: Date) {
  if (Number.isNaN(scheduledAt.getTime())) {
    return "Please choose a valid date and time.";
  }
  const now = new Date();
  const maxBookingDate = new Date(now);
  maxBookingDate.setUTCDate(maxBookingDate.getUTCDate() + MAX_BOOKING_WINDOW_DAYS);

  if (scheduledAt <= now) {
    return "Please choose a time in the future.";
  }
  if (scheduledAt > maxBookingDate) {
    return `Meetings can only be booked up to ${MAX_BOOKING_WINDOW_DAYS} days ahead.`;
  }
  return null;
}
