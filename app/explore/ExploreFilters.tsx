"use client";

import React, { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DEFAULT_TOPIC_NAMES, COMMON_LANGUAGES } from "@/constants/topics";

const TOPICS = ["All", ...DEFAULT_TOPIC_NAMES];

export default function ExploreFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const activeTopic = searchParams.get("topic") || "All";
  const location = searchParams.get("location") || "";
  const language = searchParams.get("language") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const sort = searchParams.get("sort") || "relevance";

  const pushParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (!value || value === "All") next.delete(key);
      else next.set(key, value);
    });
    const qs = next.toString();
    startTransition(() => {
      router.push(qs ? `/explore?${qs}` : "/explore");
    });
  };

  return (
    <div className="w-full flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <span className="text-lg font-bold text-zinc-800 dark:text-zinc-300">
          Filter by interest
        </span>
        <div className="flex flex-wrap gap-3">
          {TOPICS.map((topic) => {
            const isSelected = activeTopic === topic;
            return (
              <button
                key={topic}
                onClick={() => pushParams({ topic })}
                disabled={isPending}
                aria-pressed={isSelected}
                className={`px-5 py-3 rounded-full border-3 text-lg font-extrabold transition-all cursor-pointer min-h-[48px] focus:outline-none focus:ring-4 focus:ring-amber-500/80 ${
                  isSelected
                    ? "bg-blue-800 border-blue-900 text-white dark:bg-blue-600 dark:border-blue-500"
                    : "bg-white border-zinc-400 text-zinc-900 hover:border-zinc-500 dark:bg-zinc-900 dark:border-zinc-700 dark:text-zinc-200"
                } disabled:opacity-50`}
              >
                {topic}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <label className="flex flex-col gap-2 text-left">
          <span className="text-base font-bold">General location</span>
          <input
            defaultValue={location}
            placeholder="e.g. Colombo"
            className="rounded-xl border-3 border-zinc-400 px-4 py-3 text-lg font-semibold min-h-[48px]"
            onBlur={(e) => pushParams({ location: e.target.value.trim() || null })}
          />
        </label>
        <label className="flex flex-col gap-2 text-left">
          <span className="text-base font-bold">Language</span>
          <select
            value={language}
            onChange={(e) => pushParams({ language: e.target.value || null })}
            className="rounded-xl border-3 border-zinc-400 px-4 py-3 text-lg font-semibold min-h-[48px]"
          >
            <option value="">Any</option>
            {COMMON_LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-left">
          <span className="text-base font-bold">Max price</span>
          <input
            type="number"
            min={0}
            defaultValue={maxPrice}
            placeholder="Any"
            className="rounded-xl border-3 border-zinc-400 px-4 py-3 text-lg font-semibold min-h-[48px]"
            onBlur={(e) => pushParams({ maxPrice: e.target.value || null })}
          />
        </label>
        <label className="flex flex-col gap-2 text-left">
          <span className="text-base font-bold">Sort by</span>
          <select
            value={sort}
            onChange={(e) => pushParams({ sort: e.target.value })}
            className="rounded-xl border-3 border-zinc-400 px-4 py-3 text-lg font-semibold min-h-[48px]"
          >
            <option value="relevance">Relevance</option>
            <option value="rating">Rating</option>
            <option value="price">Price</option>
          </select>
        </label>
      </div>
    </div>
  );
}
