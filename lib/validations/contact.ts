import { z } from "zod";
import { sanitizePlainText } from "@/lib/security";

/** E.164-ish international or local digits; private meeting contact only. */
export const PhoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[^\d+]/g, ""))
  .refine((v) => v.length === 0 || /^\+?\d{7,15}$/.test(v), {
    message: "Enter a valid phone number (7–15 digits, optional leading +).",
  });

export const ContactInfoSchema = z.object({
  contactPhone: PhoneSchema,
  contactWhatsApp: PhoneSchema.optional().or(z.literal("")),
});

export const ContactInfoRequiredSchema = ContactInfoSchema.refine(
  (v) => v.contactPhone.length >= 7,
  { message: "A mobile phone number is required so confirmed meetings can be coordinated.", path: ["contactPhone"] }
);

export function normalizeContactPhone(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = sanitizePlainText(value, 20).replace(/[^\d+]/g, "");
  if (!cleaned || cleaned.length < 7) return null;
  return cleaned;
}
