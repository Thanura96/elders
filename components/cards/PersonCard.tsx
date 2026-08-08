import React from "react";
import Image from "next/image";
import Link from "next/link";
import Button from "@/components/ui/button";

export interface PersonCardProps {
  id: string;
  name: string;
  bio: string | null;
  topics: string[];
  languages?: string[];
  location?: string | null;
  image?: string | null;
  pricePerSession?: number | null;
  averageRating?: number | null;
  matchScore?: number;
  availabilityNote?: string | null;
  showBookButton?: boolean;
}

export const PersonCard: React.FC<PersonCardProps> = ({
  id,
  name,
  bio,
  topics,
  languages = [],
  location,
  image,
  pricePerSession,
  averageRating,
  matchScore,
  availabilityNote,
  showBookButton = false,
}) => {
  const initials = name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex flex-col gap-4 p-6 rounded-2xl border-3 border-zinc-300 bg-white dark:bg-zinc-900 dark:border-zinc-700 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center gap-4">
        {image ? (
          <Image
            src={image}
            alt={`${name}'s profile picture`}
            width={64}
            height={64}
            className="rounded-full object-cover border-2 border-blue-800"
          />
        ) : (
          <div
            className="w-16 h-16 rounded-full bg-blue-100 border-3 border-blue-800 text-blue-900 font-bold flex items-center justify-center text-xl dark:bg-blue-950 dark:border-blue-500 dark:text-blue-100"
            aria-hidden="true"
          >
            {initials}
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-2xl font-bold text-zinc-950 dark:text-zinc-50 leading-tight truncate">
            {name}
          </h3>
          <div className="flex flex-wrap gap-2 mt-1">
            {location && (
              <span className="text-sm font-bold text-zinc-600 dark:text-zinc-400">
                {location}
              </span>
            )}
            {typeof averageRating === "number" && (
              <span className="text-sm font-extrabold text-amber-800">
                ★ {averageRating.toFixed(1)}
              </span>
            )}
            {typeof matchScore === "number" && (
              <span className="text-sm font-bold text-blue-800">
                Match {matchScore}%
              </span>
            )}
          </div>
        </div>
      </div>

      <p className="text-lg text-zinc-800 dark:text-zinc-300 leading-relaxed font-medium line-clamp-3">
        {bio || "This person has not written a biography yet."}
      </p>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
          Interests
        </span>
        <div className="flex flex-wrap gap-2">
          {topics.map((topic) => (
            <span
              key={topic}
              className="bg-amber-100 text-amber-950 border-2 border-amber-700 font-extrabold text-base px-3.5 py-1 rounded-full dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-600"
            >
              {topic}
            </span>
          ))}
        </div>
      </div>

      {languages.length > 0 && (
        <p className="text-base font-semibold text-zinc-600">
          Languages: {languages.join(", ")}
        </p>
      )}

      {availabilityNote && (
        <p className="text-base font-semibold text-zinc-600">
          Availability: {availabilityNote}
        </p>
      )}

      {typeof pricePerSession === "number" && pricePerSession > 0 && (
        <p className="text-lg font-black text-blue-900 dark:text-blue-300">
          From ${pricePerSession.toFixed(2)} / meeting
        </p>
      )}

      <div className="flex flex-col sm:flex-row gap-3 mt-2 pt-4 border-t-2 border-zinc-200 dark:border-zinc-700">
        <Button href={`/people/${id}`} variant="outline" size="lg" className="w-full">
          View Profile
        </Button>
        {showBookButton && (
          <Button href={`/bookings/${id}`} variant="primary" size="lg" className="w-full">
            Arrange Meeting
          </Button>
        )}
      </div>
    </div>
  );
};

/** @deprecated Use PersonCard */
export const ExpertCard = PersonCard;
export default PersonCard;
