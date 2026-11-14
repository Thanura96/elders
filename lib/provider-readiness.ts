import { prisma } from "@/lib/prisma";

export type ProviderReadiness = {
  hasIntroduction: boolean;
  hasTopics: boolean;
  hasPrivateContact: boolean;
  hasServiceArea: boolean;
  hasActiveOffer: boolean;
  hasAvailability: boolean;
  hasVenue: boolean;
  ready: boolean;
};

export async function getProviderReadiness(providerId: string): Promise<ProviderReadiness> {
  const [user, offerCount, availabilityCount, venueCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: providerId },
      select: { bio: true, topics: true, contactPhone: true, providerServiceArea: true, location: true },
    }),
    prisma.meetingOffer.count({ where: { providerId, active: true } }),
    prisma.providerAvailability.count({ where: { providerId, active: true } }),
    prisma.providerVenue.count({ where: { providerId, active: true } }),
  ]);

  const readiness = {
    hasIntroduction: Boolean(user?.bio && user.bio.trim().length >= 30),
    hasTopics: Boolean(user?.topics.length),
    hasPrivateContact: Boolean(user?.contactPhone),
    hasServiceArea: Boolean(user?.providerServiceArea || user?.location),
    hasActiveOffer: offerCount > 0,
    hasAvailability: availabilityCount > 0,
    hasVenue: venueCount > 0,
  };
  return { ...readiness, ready: Object.values(readiness).every(Boolean) };
}

export async function syncProviderPublication(providerId: string) {
  const readiness = await getProviderReadiness(providerId);
  const existing = await prisma.user.findUnique({
    where: { id: providerId },
    select: { providerPublished: true },
  });
  const shouldPublish = readiness.ready;
  if (!existing || existing.providerPublished === shouldPublish) return readiness;

  await prisma.user.update({
    where: { id: providerId },
    data: {
      providerPublished: shouldPublish,
      providerPublishedAt: shouldPublish ? new Date() : null,
    },
  });
  return readiness;
}
