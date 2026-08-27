import { prisma } from "@/lib/prisma";
import { unstable_cache } from "next/cache";

export const getProviderRatingSummaries = unstable_cache(
  async () =>
    prisma.review.groupBy({
      by: ["revieweeId"],
      _avg: { rating: true },
      _count: { _all: true },
    }),
  ["reviewee-rating-summaries"],
  { revalidate: 300 }
);

export async function getAverageRatings(userIds: string[]): Promise<Map<string, number>> {
  if (!userIds.length) return new Map();

  const byReviewee = await prisma.review.groupBy({
    by: ["revieweeId"],
    where: { revieweeId: { in: userIds } },
    _avg: { rating: true },
  });

  const map = new Map<string, number>();
  for (const row of byReviewee) {
    if (typeof row._avg.rating === "number") {
      map.set(row.revieweeId, row._avg.rating);
    }
  }

  // Legacy reviews may only have providerId populated before migration.
  const missing = userIds.filter((id) => !map.has(id));
  if (missing.length) {
    const legacy = await prisma.review.groupBy({
      by: ["providerId"],
      where: { providerId: { in: missing } },
      _avg: { rating: true },
    });
    for (const row of legacy) {
      if (typeof row._avg.rating === "number" && !map.has(row.providerId)) {
        map.set(row.providerId, row._avg.rating);
      }
    }
  }

  return map;
}
