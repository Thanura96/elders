import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import PersonCard from "@/components/cards/PersonCard";
import EmptyState from "@/components/cards/EmptyState";
import ExploreFilters from "./ExploreFilters";
import { Suspense } from "react";
import { sortByMatchScore } from "@/lib/matching";
import { hasCapability } from "@/lib/capabilities";
import { getAverageRatings } from "@/lib/reviews";
import { getDiscoveryExclusionIds } from "@/lib/blocking";
import { PUBLIC_PROFILE_SELECT } from "@/lib/privacy";

interface ExplorePageProps {
  searchParams: Promise<{
    topic?: string;
    location?: string;
    language?: string;
    maxPrice?: string;
    sort?: string;
    q?: string;
    availability?: string;
    minRating?: string;
  }>;
}

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const params = await searchParams;
  const activeTopic = params.topic && params.topic !== "All" ? params.topic : undefined;
  const location = params.location?.trim() || undefined;
  const language = params.language?.trim() || undefined;
  const maxPrice = params.maxPrice ? Number(params.maxPrice) : undefined;
  const sort = params.sort || "relevance";
  const query = params.q?.trim().toLocaleLowerCase() || "";
  const availability = params.availability || "";
  const minRating = params.minRating ? Number(params.minRating) : 0;

  const viewer = await prisma.user.findUnique({
    where: { id: session.user.id! },
    select: { id: true, role: true, capabilities: true, topics: true, languages: true },
  });
  if (!viewer) redirect("/login");
  const canBook = hasCapability(viewer, "MEMBER") || viewer.role === "ADMIN";
  const excluded = await getDiscoveryExclusionIds(session.user.id!);

  const providers = await prisma.user.findMany({
    where: {
      accountStatus: "ACTIVE",
      bio: { not: null },
      providerPublished: true,
      id: { notIn: [session.user.id!, ...excluded] },
      OR: [{ role: "PROVIDER" }, { capabilities: { has: "PROVIDER" } }],
      ...(activeTopic ? { topics: { has: activeTopic } } : {}),
      ...(location
        ? { location: { contains: location } }
        : {}),
      ...(language ? { languages: { has: language } } : {}),
    },
    select: PUBLIC_PROFILE_SELECT,
    orderBy: { createdAt: "desc" },
  });

  const activeOffers = await prisma.meetingOffer.findMany({
    where: { providerId: { in: providers.map((provider) => provider.id) }, active: true },
    select: { providerId: true, topic: true, priceCents: true },
  });
  const offersByProvider = new Map<string, { topic: string; priceCents: number }[]>();
  for (const offer of activeOffers) {
    offersByProvider.set(offer.providerId, [...(offersByProvider.get(offer.providerId) ?? []), offer]);
  }
  const bookableProviders = providers
    .map((provider) => {
      const offers = offersByProvider.get(provider.id) ?? [];
      const startingPriceCents = offers.length ? Math.min(...offers.map((offer) => offer.priceCents)) : null;
      return {
        ...provider,
        priceCents: startingPriceCents,
        pricePerSession: startingPriceCents === null ? null : startingPriceCents / 100,
        offerCount: offers.length,
        hasSelectedOffer: !activeTopic || offers.some((offer) => offer.topic === activeTopic),
      };
    })
    .filter((provider) => provider.offerCount > 0 && provider.hasSelectedOffer);

  const ratings = await getAverageRatings(bookableProviders.map((p) => p.id));

  const availableProviderIds = availability === "available"
    ? new Set(
        (await prisma.providerAvailability.findMany({
          where: { providerId: { in: bookableProviders.map((provider) => provider.id) }, active: true },
          select: { providerId: true },
        })).map((row) => row.providerId)
      )
    : null;

  const completedCounts = await prisma.session.groupBy({
    by: ["providerId"],
    where: {
      providerId: { in: bookableProviders.map((p) => p.id) },
      status: "COMPLETED",
    },
    _count: { _all: true },
  });
  const completedMap = new Map(
    completedCounts.map((c) => [c.providerId, c._count._all])
  );

  let ranked = sortByMatchScore(
    bookableProviders.map((p) => ({
      ...p,
      averageRating: ratings.get(p.id) ?? null,
      completedMeetings: completedMap.get(p.id) ?? 0,
    })),
    {
      selectedTopic: activeTopic,
      viewerTopics: viewer.topics,
      location,
      language,
      maxPrice,
    }
  );

  if (query) {
    ranked = ranked.filter((person) =>
      [person.name, person.bio, person.location, ...person.topics, ...person.languages]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLocaleLowerCase().includes(query))
    );
  }

  if (availableProviderIds) {
    ranked = ranked.filter((person) => availableProviderIds.has(person.id));
  }

  if (minRating > 0 && !Number.isNaN(minRating)) {
    ranked = ranked.filter((person) => (person.averageRating ?? 0) >= minRating);
  }

  if (typeof maxPrice === "number" && !Number.isNaN(maxPrice)) {
    ranked = ranked.filter((person) => (person.pricePerSession ?? Infinity) <= maxPrice);
  }

  if (sort === "rating") {
    ranked = [...ranked].sort(
      (a, b) => (b.averageRating ?? 0) - (a.averageRating ?? 0)
    );
  } else if (sort === "price") {
    ranked = [...ranked].sort(
      (a, b) => (a.pricePerSession ?? 9999) - (b.pricePerSession ?? 9999)
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-5 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col gap-3 text-left">
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Find your next conversation</p>
        <h1 className="text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl">
          Discover People
        </h1>
        <p className="max-w-2xl text-lg leading-7 text-zinc-600 sm:text-xl">
          Find someone to meet around shared interests. Profiles show only the details that help you choose; private contact information stays protected.
        </p>
      </div>

      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-stone-200" />}>
        <ExploreFilters />
      </Suspense>

      <div className="flex items-center justify-between gap-4">
        <p className="text-sm font-semibold text-zinc-600" aria-live="polite">{ranked.length} {ranked.length === 1 ? "person" : "people"} found</p>
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {ranked.map((person) => (
          <PersonCard
            key={person.id}
            id={person.id}
            name={person.name}
            bio={person.bio}
            topics={person.topics}
            languages={person.languages}
            location={person.location}
            image={person.image}
            pricePerSession={person.pricePerSession}
            priceCents={person.priceCents}
            offerCount={person.offerCount}
            averageRating={person.averageRating}
            matchScore={person.matchScore}
            availabilityNote={person.availabilityNote}
            showBookButton={canBook}
          />
        ))}
      </div>

      {ranked.length === 0 && (
        <EmptyState
          title={activeTopic ? `No people found for "${activeTopic}"` : "No people available yet"}
          description={
            activeTopic
              ? `Try another topic or clear filters to see more people.`
              : "Check back soon as more people join Connected."
          }
          icon="🌱"
        />
      )}
    </main>
  );
}
