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
  offerId: z.string().min(1).optional(),
  topic: z.string().trim().min(1, "Please choose a topic.").max(120),
  scheduledAt: z.string().datetime({ message: "Please choose a valid date and time." }),
  durationMinutes: z.coerce
    .number()
    .refine((v) => (ALLOWED_DURATIONS as readonly number[]).includes(v), {
      message: "Choose a valid meeting duration.",
    }),
  meetingLocationId: z.string().min(1, "Please choose a meeting location."),
});

export const MeetingOfferSchema = z.object({
  id: z.string().min(1).optional(),
  topic: z.string().trim().min(1, "Choose a topic.").max(120),
  title: z.string().trim().min(4, "Give your meeting a clear title.").max(100),
  description: z.string().trim().max(900).optional(),
  pricePerSession: z.coerce
    .number()
    .min(100, "Set a meeting price of at least LKR 100.")
    .max(500_000, "Set a meeting price below LKR 500,000."),
  durationMinutes: z.coerce
    .number()
    .refine((v) => (ALLOWED_DURATIONS as readonly number[]).includes(v), {
      message: "Choose a valid meeting duration.",
    }),
});

export const ProviderProfileSettingsSchema = z.object({
  bio: z.string().trim().min(30, "Write at least a short introduction (30 characters).").max(2_000),
  topics: z.array(z.string().trim().min(1).max(120)).min(1, "Choose at least one topic."),
  languages: z.array(z.string().trim().min(1).max(80)).max(12).default([]),
  location: z.string().trim().min(2, "Add your general city or region.").max(100),
  availabilityNote: z.string().trim().max(500).optional(),
  providerServiceArea: z.string().trim().min(2, "Add the city or area where you meet.").max(100),
  providerMinimumNoticeHours: z.coerce.number().int().min(1).max(168),
  providerMaxBookingDays: z.coerce.number().int().min(7).max(180),
  providerBufferMinutes: z.coerce.number().int().refine((value) => [0, 15, 30, 45, 60].includes(value), {
    message: "Choose a valid buffer.",
  }),
});

export const AvailabilityExceptionSchema = z.object({
  dateYmd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date."),
  note: z.string().trim().max(180).optional(),
});

export const BookingMessageSchema = z.object({
  sessionId: z.string().min(1),
  body: z.string().trim().min(1, "Write a message first.").max(1_000),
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

export function validateBookingTime(
  scheduledAt: Date,
  options: { minimumNoticeHours?: number; maxBookingDays?: number } = {}
) {
  if (Number.isNaN(scheduledAt.getTime())) {
    return "Please choose a valid date and time.";
  }
  const now = new Date();
  const minimumNoticeHours = options.minimumNoticeHours ?? 0;
  const maxBookingDays = options.maxBookingDays ?? MAX_BOOKING_WINDOW_DAYS;
  const earliestBookingDate = new Date(now.getTime() + minimumNoticeHours * 60 * 60 * 1000);
  const maxBookingDate = new Date(now);
  maxBookingDate.setUTCDate(maxBookingDate.getUTCDate() + maxBookingDays);

  if (scheduledAt <= now) {
    return "Please choose a time in the future.";
  }
  if (scheduledAt < earliestBookingDate) {
    return minimumNoticeHours === 1
      ? "This person needs at least 1 hour of notice."
      : `This person needs at least ${minimumNoticeHours} hours of notice.`;
  }
  if (scheduledAt > maxBookingDate) {
    return `This person accepts bookings up to ${maxBookingDays} days ahead.`;
  }
  return null;
}
