import { z } from "zod";

export const SESSION_SLOT_MINUTES = [0, 15, 30, 45] as const;
export const FIRST_BOOKING_HOUR_UTC = 9;
export const LAST_BOOKING_HOUR_UTC = 16;
export const MAX_BOOKING_WINDOW_DAYS = 6;

export const ProviderPriceSchema = z.object({
  pricePerSession: z.coerce
    .number()
    .min(5, "Set a meeting price of at least $5.")
    .max(2_000, "Set a meeting price below $2,000."),
});

/** @deprecated Use ProviderPriceSchema */
export const ExpertPriceSchema = ProviderPriceSchema;

export const CreateBookingSchema = z.object({
  providerId: z.string().min(1, "Please choose a person to meet."),
  topic: z.string().trim().min(1, "Please choose a topic.").max(120),
  scheduledAt: z.string().datetime({ message: "Please choose a valid date and time." }),
});

export const AvailabilityQuerySchema = z.object({
  providerId: z.string().min(1).optional(),
  expertId: z.string().min(1).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date."),
}).refine((d) => d.providerId || d.expertId, { message: "Provider is required." });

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
    return "Meetings can only be booked up to 6 days ahead.";
  }
  if (
    scheduledAt.getUTCHours() < FIRST_BOOKING_HOUR_UTC ||
    scheduledAt.getUTCHours() > LAST_BOOKING_HOUR_UTC ||
    !SESSION_SLOT_MINUTES.includes(
      scheduledAt.getUTCMinutes() as (typeof SESSION_SLOT_MINUTES)[number]
    ) ||
    scheduledAt.getUTCSeconds() !== 0
  ) {
    return "Choose a 15-minute time between 9:00 AM and 5:00 PM UTC.";
  }

  return null;
}
