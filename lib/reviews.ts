import { prisma } from "@/lib/prisma";
import { unstable_cache } from "next/cache";

export const getProviderRatingSummaries = unstable_cache(
  async () =>
    prisma.review.groupBy({
      by: ["providerId"],
      _avg: { rating: true },
      _count: { _all: true },
    }),
  ["provider-rating-summaries"],
  { revalidate: 300 }
);

/** @deprecated */
export const getExpertRatingSummaries = getProviderRatingSummaries;

export async function getAverageRatings(providerIds: string[]): Promise<Map<string, number>> {
  if (!providerIds.length) return new Map();
  const rows = await prisma.review.groupBy({
    by: ["providerId"],
    where: { providerId: { in: providerIds } },
    _avg: { rating: true },
  });
  return new Map(
    rows
      .filter((r) => typeof r._avg.rating === "number")
      .map((r) => [r.providerId, r._avg.rating as number])
  );
}

