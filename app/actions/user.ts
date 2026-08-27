"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OnboardingSchema } from "@/lib/validations/auth";
import { ContactInfoRequiredSchema, normalizeContactPhone } from "@/lib/validations/contact";
import { revalidatePath } from "next/cache";
import { checkRateLimit } from "@/lib/rate-limit";

export async function updateOnboardingAction(formData: FormData) {
  const session = await auth();
  if (!session || !session.user?.id) {
    return { error: "You must be logged in to complete onboarding." };
  }

  const bio = formData.get("bio") as string;
  const topicsJson = formData.get("topics") as string;
  const languagesJson = formData.get("languages") as string;
  const location = (formData.get("location") as string) || "";
  const availabilityNote = (formData.get("availabilityNote") as string) || "";
  const image = (formData.get("image") as string) || "";
  const contactPhone = (formData.get("contactPhone") as string) || "";
  const contactWhatsApp = (formData.get("contactWhatsApp") as string) || "";

  let topics: string[] = [];
  let languages: string[] = [];
  try {
    topics = JSON.parse(topicsJson);
  } catch {
    return { error: "Invalid format for selected topics." };
  }
  try {
    languages = languagesJson ? JSON.parse(languagesJson) : [];
  } catch {
    return { error: "Invalid format for languages." };
  }

  const validation = OnboardingSchema.safeParse({
    bio,
    topics,
    languages,
    location,
    availabilityNote,
    image,
    contactPhone,
    contactWhatsApp,
  });
  if (!validation.success) {
    return {
      error: validation.error.issues[0].message,
    };
  }

  const phone = normalizeContactPhone(validation.data.contactPhone);
  const whatsapp = normalizeContactPhone(validation.data.contactWhatsApp || "") ;
  if (!phone) {
    return { error: "Enter a valid mobile phone number for meeting coordination." };
  }

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        bio: validation.data.bio,
        topics: validation.data.topics,
        languages: validation.data.languages ?? [],
        location: validation.data.location || null,
        availabilityNote: validation.data.availabilityNote || null,
        image: image || null,
        contactPhone: phone,
        contactWhatsApp: whatsapp,
      },
    });

    revalidatePath("/explore");
    revalidatePath("/dashboard");

    return { success: true };
  } catch (error) {
    console.error("Onboarding error:", error);
    return { error: "An error occurred while updating your profile. Please try again." };
  }
}

/** Update private meeting contact details (never shown on public profiles). */
export async function updateContactInfoAction(input: {
  contactPhone: string;
  contactWhatsApp?: string;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "You must be signed in." };
  }

  const rate = checkRateLimit(`contact-update:${session.user.id}`, 20, 60 * 60 * 1000);
  if (!rate.allowed) {
    return { error: "Please wait before updating contact details again." };
  }

  const parsed = ContactInfoRequiredSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid contact details." };
  }

  const phone = normalizeContactPhone(parsed.data.contactPhone);
  const whatsapp = normalizeContactPhone(parsed.data.contactWhatsApp || "");
  if (!phone) {
    return { error: "Enter a valid mobile phone number." };
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      contactPhone: phone,
      contactWhatsApp: whatsapp,
    },
  });

  revalidatePath("/dashboard");
  revalidatePath("/onboarding");
  return { success: true };
}
