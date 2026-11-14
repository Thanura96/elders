import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isProvider } from "@/lib/capabilities";
import { getProviderReadiness } from "@/lib/provider-readiness";
import OfferMeetingsSetup from "@/components/provider/OfferMeetingsSetup";

export default async function OfferMeetingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      role: true,
      capabilities: true,
      bio: true,
      topics: true,
      languages: true,
      location: true,
      availabilityNote: true,
      providerServiceArea: true,
      providerMinimumNoticeHours: true,
      providerMaxBookingDays: true,
      providerBufferMinutes: true,
      providerPublished: true,
      contactPhone: true,
    },
  });
  if (!user) redirect("/login");
  const canOffer = isProvider(user);

  const [offers, locations, venues, readiness] = await Promise.all([
    canOffer
      ? prisma.meetingOffer.findMany({
          where: { providerId: user.id },
          orderBy: { createdAt: "desc" },
          select: { id: true, topic: true, title: true, description: true, priceCents: true, durationMinutes: true, active: true },
        })
      : Promise.resolve([]),
    prisma.meetingLocation.findMany({
      where: { active: true, approved: true },
      orderBy: [{ city: "asc" }, { name: "asc" }],
      select: { id: true, name: true, city: true },
    }),
    canOffer
      ? prisma.providerVenue.findMany({
          where: { providerId: user.id, active: true },
          select: { meetingLocationId: true },
        })
      : Promise.resolve([]),
    canOffer ? getProviderReadiness(user.id) : Promise.resolve(null),
  ]);

  return (
    <OfferMeetingsSetup
      canOffer={canOffer}
      profile={user}
      offers={offers}
      locations={locations}
      selectedVenueIds={venues.map((venue) => venue.meetingLocationId)}
      readiness={readiness}
      publicProfileId={user.id}
    />
  );
}
