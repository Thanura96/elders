import { z } from "zod";
import { sanitizePlainText } from "@/lib/security";

export const ReviewSchema = z.object({
  sessionId: z.string().min(1),
  rating: z.coerce.number().int().min(1, "Choose a rating from 1 to 5.").max(5),
  comment: z.string().optional().transform((value) => sanitizePlainText(value ?? "", 800)),
});

export const ReportSchema = z.object({
  sessionId: z.string().min(1).optional(),
  reportedUserId: z.string().min(1).optional(),
  targetType: z.enum(["USER", "BOOKING", "BEHAVIOR", "PAYMENT"]).optional(),
  reason: z
    .string()
    .transform((value) => sanitizePlainText(value, 800))
    .pipe(z.string().min(10, "Please share a little more detail (at least 10 characters).")),
  description: z
    .string()
    .optional()
    .transform((value) => sanitizePlainText(value ?? "", 2000)),
}).refine((v) => Boolean(v.reportedUserId || v.sessionId), {
  message: "Select a person or meeting to report.",
});

export const AccountStatusSchema = z.enum(["ACTIVE", "SUSPENDED", "BANNED"]);
export const ReportResolutionSchema = z.enum(["RESOLVED", "DISMISSED"]);
