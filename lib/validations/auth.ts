import { z } from "zod";
import { DEFAULT_TOPIC_NAMES } from "@/constants/topics";

export const CapabilityEnum = z.enum(["MEMBER", "PROVIDER"]);

export const SignUpSchema = z
  .object({
    name: z.string().min(2, { message: "Name must be at least 2 characters long." }),
    email: z.string().email({ message: "Please enter a valid email address." }),
    password: z.string().min(6, { message: "Password must be at least 6 characters long." }),
    wantsMember: z.boolean().optional().default(true),
    wantsProvider: z.boolean().optional().default(false),
  })
  .refine((data) => data.wantsMember || data.wantsProvider, {
    message: "Choose at least one: discover people, or offer your knowledge.",
    path: ["wantsMember"],
  });

/** Client form fields only (capabilities chosen via buttons, validated in the server action). */
export const SignUpFormSchema = z.object({
  name: z.string().min(2, { message: "Name must be at least 2 characters long." }),
  email: z.string().email({ message: "Please enter a valid email address." }),
  password: z.string().min(6, { message: "Password must be at least 6 characters long." }),
});

export const LoginSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email address." }),
  password: z.string().min(1, { message: "Password is required." }),
});

export const OnboardingSchema = z.object({
  bio: z
    .string()
    .min(10, { message: "Bio must be at least 10 characters so others can get to know you." })
    .max(500, { message: "Bio must not exceed 500 characters." }),
  topics: z
    .array(z.string())
    .min(1, { message: "Please select at least one interest." }),
  languages: z.array(z.string()).default([]),
  location: z
    .string()
    .max(80, { message: "Use a general area only (city or region)." })
    .optional()
    .or(z.literal("")),
  availabilityNote: z.string().max(300).optional().or(z.literal("")),
  image: z.string().optional(),
  enableProvider: z.boolean().optional(),
  contactPhone: z
    .string()
    .trim()
    .min(7, { message: "Enter a mobile number so confirmed meetings can be coordinated." })
    .max(20),
  contactWhatsApp: z.string().trim().max(20).optional().or(z.literal("")),
});

export const DiscoverFilterSchema = z.object({
  topic: z.string().optional(),
  location: z.string().optional(),
  language: z.string().optional(),
  maxPrice: z.coerce.number().positive().optional(),
  sort: z.enum(["relevance", "rating", "price"]).optional(),
});

export type SignUpInput = z.infer<typeof SignUpSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type OnboardingInput = z.infer<typeof OnboardingSchema>;

export function isKnownTopic(name: string): boolean {
  return (DEFAULT_TOPIC_NAMES as readonly string[]).includes(name);
}
