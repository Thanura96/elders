"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  MeetingOfferSchema,
  ProviderProfileSettingsSchema,
} from "@/lib/validations/booking";
import { priceToCents } from "@/lib/money";
import { isProvider } from "@/lib/capabilities";
import { syncProviderPublication, getProviderReadiness } from "@/lib/provider-readiness";

async function currentProvider() {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be signed in." } as const;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, accountStatus: true, role: true, capabilities: true },
  });
  if (!user || user.accountStatus !== "ACTIVE") {
    return { error: "Your account cannot offer meetings right now." } as const;
  }
  if (!isProvider(user)) {
    return { error: "Start offering meetings before changing these details." } as const;
  }
  return { user } as const;
}

function revalidateOfferingPaths(providerId?: string) {
  revalidatePath("/offer");
  revalidatePath("/dashboard");
  revalidatePath("/schedule");
  revalidatePath("/explore");
  revalidatePath("/");
  if (providerId) revalidatePath(`/people/${providerId}`);
}

/** Add the provider capability without changing a person's account identity. */
export async function startOfferingMeetingsAction() {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be signed in." };

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true, capabilities: true },
  });
  if (!user || user.accountStatus !== "ACTIVE") {
    return { error: "Your account cannot offer meetings right now." };
  }
  const capabilities = Array.from(new Set([...(user.capabilities ?? []), "PROVIDER"]));
  await prisma.user.update({
    where: { id: session.user.id },
    data: { capabilities },
  });
  revalidateOfferingPaths(session.user.id);
  return { success: true };
}

/** Enable booking other people without requiring a separate account or role switch. */
export async function startDiscoveringPeopleAction() {
  const session = await auth();
  if (!session?.user?.id) return { error: "You must be signed in." };
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true, capabilities: true },
  });
  if (!user || user.accountStatus !== "ACTIVE") {
    return { error: "Your account cannot book meetings right now." };
  }
  await prisma.user.update({
    where: { id: session.user.id },
    data: { capabilities: Array.from(new Set([...(user.capabilities ?? []), "MEMBER"])) },
  });
  revalidatePath("/dashboard");
  revalidatePath("/explore");
  return { success: true };
}

export async function saveProviderProfileAction(input: {
  bio: string;
  topics: string[];
  languages?: string[];
  location: string;
  availabilityNote?: string;
  providerServiceArea: string;
  providerMinimumNoticeHours: number;
  providerMaxBookingDays: number;
  providerBufferMinutes: number;
}) {
  const current = await currentProvider();
  if ("error" in current) return { error: current.error };
  const rate = checkRateLimit(`provider-profile:${current.user.id}`, 20, 60 * 60 * 1000);
  if (!rate.allowed) return { error: "Please wait before updating your public profile again." };

  const parsed = ProviderProfileSettingsSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check your profile details." };
  const activeOfferTopics = await prisma.meetingOffer.findMany({
    where: { providerId: current.user.id, active: true },
    select: { topic: true },
  });
  if (activeOfferTopics.some((offer) => !parsed.data.topics.includes(offer.topic))) {
    return { error: "Keep the topic for every live meeting offer selected on your public profile." };
  }

  await prisma.user.update({
    where: { id: current.user.id },
    data: {
      bio: parsed.data.bio,
      topics: Array.from(new Set(parsed.data.topics)),
      languages: Array.from(new Set(parsed.data.languages ?? [])),
      location: parsed.data.location,
      availabilityNote: parsed.data.availabilityNote || null,
      providerServiceArea: parsed.data.providerServiceArea,
      providerMinimumNoticeHours: parsed.data.providerMinimumNoticeHours,
      providerMaxBookingDays: parsed.data.providerMaxBookingDays,
      providerBufferMinutes: parsed.data.providerBufferMinutes,
    },
  });
  const readiness = await syncProviderPublication(current.user.id);
  revalidateOfferingPaths(current.user.id);
  return { success: true, readiness };
}

export async function saveMeetingOfferAction(input: {
  id?: string;
  topic: string;
  title: string;
  description?: string;
  pricePerSession: number;
  durationMinutes: number;
}) {
  const current = await currentProvider();
  if ("error" in current) return { error: current.error };
  const parsed = MeetingOfferSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check this meeting offer." };
  const providerProfile = await prisma.user.findUnique({
    where: { id: current.user.id },
    select: { topics: true },
  });
  if (!providerProfile?.topics.includes(parsed.data.topic)) {
    return { error: "Save this topic in your public profile before creating an offer for it." };
  }

  const priceCents = priceToCents(parsed.data.pricePerSession);
  if (parsed.data.id) {
    const offer = await prisma.meetingOffer.findFirst({
      where: { id: parsed.data.id, providerId: current.user.id },
      select: { id: true },
    });
    if (!offer) return { error: "Meeting offer not found." };
    await prisma.meetingOffer.update({
      where: { id: offer.id },
      data: {
        topic: parsed.data.topic,
        title: parsed.data.title,
        description: parsed.data.description || null,
        priceCents,
        durationMinutes: parsed.data.durationMinutes,
      },
    });
  } else {
    await prisma.meetingOffer.create({
      data: {
        providerId: current.user.id,
        topic: parsed.data.topic,
        title: parsed.data.title,
        description: parsed.data.description || null,
        priceCents,
        durationMinutes: parsed.data.durationMinutes,
      },
    });
  }
  const readiness = await syncProviderPublication(current.user.id);
  revalidateOfferingPaths(current.user.id);
  return { success: true, readiness };
}

export async function setMeetingOfferActiveAction(offerId: string, active: boolean) {
  const current = await currentProvider();
  if ("error" in current) return { error: current.error };
  const offer = await prisma.meetingOffer.findFirst({
    where: { id: offerId, providerId: current.user.id },
    select: { id: true },
  });
  if (!offer) return { error: "Meeting offer not found." };
  await prisma.meetingOffer.update({ where: { id: offer.id }, data: { active } });
  const readiness = await syncProviderPublication(current.user.id);
  revalidateOfferingPaths(current.user.id);
  return { success: true, readiness };
}

export async function deleteMeetingOfferAction(offerId: string) {
  const current = await currentProvider();
  if ("error" in current) return { error: current.error };
  const offer = await prisma.meetingOffer.findFirst({
    where: { id: offerId, providerId: current.user.id },
    select: { id: true },
  });
  if (!offer) return { error: "Meeting offer not found." };
  const booked = await prisma.session.count({
    where: { offerId: offer.id, status: { in: ["PENDING", "PENDING_PAYMENT", "PAID", "CONFIRMED"] } },
  });
  if (booked) return { error: "Pause this offer instead; it has upcoming bookings." };
  await prisma.meetingOffer.delete({ where: { id: offer.id } });
  const readiness = await syncProviderPublication(current.user.id);
  revalidateOfferingPaths(current.user.id);
  return { success: true, readiness };
}

export async function updateProviderVenuesAction(locationIds: string[]) {
  const current = await currentProvider();
  if ("error" in current) return { error: current.error };
  const ids = Array.from(new Set(locationIds.filter(Boolean))).slice(0, 20);
  if (!ids.length) return { error: "Choose at least one approved public venue." };
  const locations = await prisma.meetingLocation.findMany({
    where: { id: { in: ids }, active: true, approved: true },
    select: { id: true },
  });
  if (locations.length !== ids.length) return { error: "One or more venues are no longer available." };

  await prisma.$transaction(async (tx) => {
    await tx.providerVenue.updateMany({
      where: { providerId: current.user.id },
      data: { active: false },
    });
    for (const location of locations) {
      await tx.providerVenue.upsert({
        where: {
          providerId_meetingLocationId: {
            providerId: current.user.id,
            meetingLocationId: location.id,
          },
        },
        create: { providerId: current.user.id, meetingLocationId: location.id, active: true },
        update: { active: true },
      });
    }
  });
  const readiness = await syncProviderPublication(current.user.id);
  revalidateOfferingPaths(current.user.id);
  return { success: true, readiness };
}

export async function publishProviderProfileAction() {
  const current = await currentProvider();
  if ("error" in current) return { error: current.error };
  const readiness = await syncProviderPublication(current.user.id);
  if (!readiness.ready) {
    return { error: "Finish every setup item before publishing.", readiness };
  }
  revalidateOfferingPaths(current.user.id);
  return { success: true, readiness };
}

export async function getMyProviderReadinessAction() {
  const current = await currentProvider();
  if ("error" in current) return { error: current.error };
  return { success: true, readiness: await getProviderReadiness(current.user.id) };
}
