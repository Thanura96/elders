"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OnboardingSchema } from "@/lib/validations/auth";
import { revalidatePath } from "next/cache";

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
  });
  if (!validation.success) {
    return {
      error: validation.error.issues[0].message,
    };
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
