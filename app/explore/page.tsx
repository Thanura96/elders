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

interface ExplorePageProps {
  searchParams: Promise<{
    topic?: string;
    location?: string;
    language?: string;
    maxPrice?: string;
    sort?: string;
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

  const canBook = hasCapability(session.user, "MEMBER") || session.user.role === "ADMIN";

  const providers = await prisma.user.findMany({
    where: {
      accountStatus: "ACTIVE",
      bio: { not: null },
      OR: [{ role: "PROVIDER" }, { capabilities: { has: "PROVIDER" } }],
      ...(activeTopic ? { topics: { has: activeTopic } } : {}),
      ...(location
        ? { location: { contains: location } }
        : {}),
      ...(language ? { languages: { has: language } } : {}),
      ...(typeof maxPrice === "number" && !Number.isNaN(maxPrice)
        ? { pricePerSession: { lte: maxPrice } }
        : {}),
    },
    orderBy: { createdAt: "desc" },
  });

  const ratings = await getAverageRatings(providers.map((p) => p.id));

  const completedCounts = await prisma.session.groupBy({
    by: ["providerId"],
    where: {
      providerId: { in: providers.map((p) => p.id) },
      status: "COMPLETED",
    },
    _count: { _all: true },
  });
  const completedMap = new Map(
    completedCounts.map((c) => [c.providerId, c._count._all])
  );

  let ranked = sortByMatchScore(
    providers.map((p) => ({
      ...p,
      averageRating: ratings.get(p.id) ?? null,
      completedMeetings: completedMap.get(p.id) ?? 0,
    })),
    {
      selectedTopic: activeTopic,
      viewerTopics: session.user.topics,
      location,
      language,
      maxPrice,
    }
  );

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
    <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
      <div className="flex flex-col gap-2 text-left">
        <h1 className="text-4xl sm:text-5xl font-black text-blue-900 dark:text-blue-400">
          Discover People
        </h1>
        <p className="text-xl font-bold text-zinc-600 dark:text-zinc-400">
          Find someone to meet around shared interests — history, gardening, chess, books, and more.
        </p>
      </div>

      <Suspense fallback={<div className="h-16 bg-zinc-200 dark:bg-zinc-800 animate-pulse rounded-full" />}>
        <ExploreFilters />
      </Suspense>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-2">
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
