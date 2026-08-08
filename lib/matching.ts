export type MatchablePerson = {
  id: string;
  topics: string[];
  languages: string[];
  location?: string | null;
  availabilityNote?: string | null;
  pricePerSession?: number | null;
  averageRating?: number | null;
  completedMeetings?: number;
};

export type MatchFilters = {
  selectedTopic?: string;
  viewerTopics?: string[];
  viewerLanguages?: string[];
  location?: string;
  language?: string;
  maxPrice?: number;
  availableOnly?: boolean;
};

/**
 * Deterministic matching score (0–100). Modular for future AI recommendations.
 */
export function scoreMatch(person: MatchablePerson, filters: MatchFilters = {}): number {
  let score = 0;

  const personTopics = person.topics ?? [];
  const personLanguages = person.languages ?? [];

  // Shared interests with viewer
  if (filters.viewerTopics?.length) {
    const shared = personTopics.filter((t) => filters.viewerTopics!.includes(t)).length;
    score += Math.min(30, shared * 10);
  }

  // Selected topic
  if (filters.selectedTopic) {
    if (personTopics.includes(filters.selectedTopic)) score += 25;
  } else if (personTopics.length) {
    score += 5;
  }

  // Language compatibility
  if (filters.language) {
    if (personLanguages.includes(filters.language)) score += 15;
  } else if (filters.viewerLanguages?.length) {
    const sharedLang = personLanguages.some((l) => filters.viewerLanguages!.includes(l));
    if (sharedLang) score += 15;
    else if (!personLanguages.length) score += 5;
  } else if (personLanguages.length) {
    score += 5;
  }

  // General location
  if (filters.location) {
    if (person.location?.toLowerCase() === filters.location.toLowerCase()) score += 15;
  } else if (person.location) {
    score += 3;
  }

  // Availability
  if (person.availabilityNote?.trim()) score += 5;
  if (filters.availableOnly && !person.availabilityNote?.trim()) score -= 20;

  // Rating (0–5 → up to 10)
  if (typeof person.averageRating === "number") {
    score += Math.min(10, person.averageRating * 2);
  }

  // Completed meetings (up to 10)
  const completed = person.completedMeetings ?? 0;
  score += Math.min(10, completed);

  // Price filter soft penalty
  if (
    typeof filters.maxPrice === "number" &&
    typeof person.pricePerSession === "number" &&
    person.pricePerSession > filters.maxPrice
  ) {
    score -= 15;
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

export function sortByMatchScore<T extends MatchablePerson>(
  people: T[],
  filters: MatchFilters = {}
): (T & { matchScore: number })[] {
  return people
    .map((p) => ({ ...p, matchScore: scoreMatch(p, filters) }))
    .sort((a, b) => b.matchScore - a.matchScore);
}
