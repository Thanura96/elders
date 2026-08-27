"use client";

import React, { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal } from "lucide-react";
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
  const query = searchParams.get("q") || "";
  const availability = searchParams.get("availability") || "";
  const minRating = searchParams.get("minRating") || "";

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
    <section className="w-full rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5" aria-label="Discover People filters">
      <div className="flex flex-col gap-4">
        <label className="relative block">
          <span className="sr-only">Search people by name, interest, language, or location</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
          <input
            defaultValue={query}
            placeholder="Search by name, interest, language, or location"
            className="min-h-12 w-full rounded-xl border border-stone-300 bg-[#f8f7f4] py-3 pl-11 pr-4 text-base font-medium text-zinc-900 placeholder:text-zinc-500 focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); pushParams({ q: event.currentTarget.value.trim() || null }); } }}
            onBlur={(event) => pushParams({ q: event.target.value.trim() || null })}
          />
        </label>
        <div className="flex items-center gap-2 text-sm font-bold text-zinc-700"><SlidersHorizontal className="h-4 w-4 text-[#1d5c63]" aria-hidden="true" /> Filter by interest</div>
        <div className="flex flex-wrap gap-2">
          {TOPICS.map((topic) => {
            const isSelected = activeTopic === topic;
            return (
              <button
                key={topic}
                onClick={() => pushParams({ topic })}
                disabled={isPending}
                aria-pressed={isSelected}
                className={`min-h-10 rounded-full border px-3 py-2 text-sm font-bold transition-colors cursor-pointer focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30 ${
                  isSelected
                    ? "bg-[#1d5c63] border-[#1d5c63] text-white"
                    : "bg-white border-stone-300 text-zinc-800 hover:border-[#1d5c63]"
                } disabled:opacity-50`}
              >
                {topic}
              </button>
            );
          })}
        </div>
      </div>

      <details className="group border-t border-stone-200 pt-4">
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between text-sm font-bold text-zinc-700 focus:outline-none focus:ring-2 focus:ring-[#c66d3d]">More filters <span className="text-[#1d5c63] transition-transform group-open:rotate-45" aria-hidden="true">+</span></summary>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="flex flex-col gap-2 text-left">
          <span className="text-sm font-bold">General location</span>
          <input
            defaultValue={location}
            placeholder="e.g. Colombo"
            className="min-h-11 rounded-xl border border-stone-300 px-3 py-2 text-base font-medium focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
            onBlur={(e) => pushParams({ location: e.target.value.trim() || null })}
          />
        </label>
        <label className="flex flex-col gap-2 text-left">
          <span className="text-sm font-bold">Availability</span>
          <select
            value={availability}
            onChange={(e) => pushParams({ availability: e.target.value || null })}
            className="min-h-11 rounded-xl border border-stone-300 px-3 py-2 text-base font-medium focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
          >
            <option value="">Any</option>
            <option value="available">Has active availability</option>
          </select>
        </label>
        <label className="flex flex-col gap-2 text-left">
          <span className="text-sm font-bold">Rating</span>
          <select
            value={minRating}
            onChange={(e) => pushParams({ minRating: e.target.value || null })}
            className="min-h-11 rounded-xl border border-stone-300 px-3 py-2 text-base font-medium focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
          >
            <option value="">Any rating</option>
            <option value="4">4 stars & up</option>
            <option value="3">3 stars & up</option>
          </select>
        </label>
        <label className="flex flex-col gap-2 text-left">
          <span className="text-sm font-bold">Language</span>
          <select
            value={language}
            onChange={(e) => pushParams({ language: e.target.value || null })}
            className="min-h-11 rounded-xl border border-stone-300 px-3 py-2 text-base font-medium focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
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
          <span className="text-sm font-bold">Max price</span>
          <input
            type="number"
            min={0}
            defaultValue={maxPrice}
            placeholder="Any"
            className="min-h-11 rounded-xl border border-stone-300 px-3 py-2 text-base font-medium focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
            onBlur={(e) => pushParams({ maxPrice: e.target.value || null })}
          />
        </label>
        <label className="flex flex-col gap-2 text-left">
          <span className="text-sm font-bold">Sort by</span>
          <select
            value={sort}
            onChange={(e) => pushParams({ sort: e.target.value })}
            className="min-h-11 rounded-xl border border-stone-300 px-3 py-2 text-base font-medium focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
          >
            <option value="relevance">Relevance</option>
            <option value="rating">Rating</option>
            <option value="price">Price</option>
          </select>
        </label>
        </div>
      </details>
    </section>
  );
}
