import Image from "next/image";
import { CalendarCheck2, Languages, MapPin, Star } from "lucide-react";
import Button from "@/components/ui/button";
import { formatCents, BOOKING_CURRENCY } from "@/lib/money";

export interface PersonCardProps {
  id: string;
  name: string;
  bio: string | null;
  topics: string[];
  languages?: string[];
  location?: string | null;
  image?: string | null;
  pricePerSession?: number | null;
  priceCents?: number | null;
  offerCount?: number;
  averageRating?: number | null;
  matchScore?: number;
  availabilityNote?: string | null;
  showBookButton?: boolean;
}

export default function PersonCard({
  id,
  name,
  bio,
  topics,
  languages = [],
  location,
  image,
  pricePerSession,
  priceCents,
  offerCount,
  averageRating,
  matchScore,
  availabilityNote,
  showBookButton = false,
}: PersonCardProps) {
  const initials = name.split(" ").map((word) => word[0]).slice(0, 2).join("").toUpperCase();
  const shownTopics = topics.slice(0, 4);

  return (
    <article className="group flex h-full flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start gap-4">
        {image ? (
          <Image src={image} alt={`${name}'s profile picture`} width={64} height={64} className="h-16 w-16 rounded-xl border border-stone-200 object-cover" />
        ) : (
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-[#e5f1ef] text-lg font-extrabold text-[#174b51]" aria-hidden="true">{initials}</div>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-xl font-bold tracking-tight text-zinc-900">{name}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-zinc-600">
            {location && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4 text-[#c66d3d]" aria-hidden="true" />{location}</span>}
            {typeof averageRating === "number" && <span className="inline-flex items-center gap-1 text-zinc-800"><Star className="h-4 w-4 fill-[#c66d3d] text-[#c66d3d]" aria-hidden="true" />{averageRating.toFixed(1)}</span>}
          </div>
        </div>
      </div>

      <p className="mt-5 line-clamp-3 text-base leading-6 text-zinc-700">{bio || "Looking to share time around the things they enjoy."}</p>

      <div className="mt-5 flex flex-wrap gap-2" aria-label={`${name}'s interests`}>
        {shownTopics.map((topic) => <span key={topic} className="rounded-full bg-[#e5f1ef] px-3 py-1 text-sm font-semibold text-[#174b51]">{topic}</span>)}
        {topics.length > shownTopics.length && <span className="rounded-full bg-stone-100 px-3 py-1 text-sm font-semibold text-zinc-600">+{topics.length - shownTopics.length}</span>}
      </div>

      <div className="mt-5 space-y-2 border-t border-stone-200 pt-4 text-sm text-zinc-600">
        {languages.length > 0 && <p className="flex items-center gap-2"><Languages className="h-4 w-4 shrink-0 text-[#1d5c63]" aria-hidden="true" /><span><span className="font-semibold text-zinc-800">Languages:</span> {languages.join(", ")}</span></p>}
        {availabilityNote && <p className="flex items-center gap-2"><CalendarCheck2 className="h-4 w-4 shrink-0 text-[#1d5c63]" aria-hidden="true" /><span>{availabilityNote}</span></p>}
      </div>

      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">Starting at</p>
          <p className="mt-0.5 text-lg font-extrabold text-zinc-900">{typeof priceCents === "number" && priceCents > 0 ? formatCents(priceCents, BOOKING_CURRENCY) : typeof pricePerSession === "number" && pricePerSession > 0 ? formatCents(Math.round(pricePerSession * 100), BOOKING_CURRENCY) : "Ask provider"}</p>
          {offerCount && <p className="mt-1 text-xs font-semibold text-zinc-500">{offerCount} {offerCount === 1 ? "meeting offer" : "meeting offers"}</p>}
        </div>
        {typeof matchScore === "number" && <span className="rounded-full bg-[#fff0e8] px-2.5 py-1 text-xs font-bold text-[#924620]">{matchScore}% match</span>}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button href={`/people/${id}`} variant={showBookButton ? "outline" : "primary"} size="md" className="w-full">View Profile</Button>
        {showBookButton && <Button href={`/bookings/${id}`} size="md" className="w-full">Book a Meeting</Button>}
      </div>
    </article>
  );
}
