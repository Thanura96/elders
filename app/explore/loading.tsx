import React from "react";

export default function ExploreLoading() {
  return (
    <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
      <div className="flex flex-col gap-3 text-left">
        <div className="h-12 w-64 bg-zinc-250 dark:bg-zinc-800 animate-pulse rounded-lg" />
        <div className="h-6 w-96 bg-zinc-250 dark:bg-zinc-800 animate-pulse rounded-lg" />
      </div>

      <div className="h-16 w-full bg-zinc-250 dark:bg-zinc-800 animate-pulse rounded-full" />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-2">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="flex flex-col gap-4 p-6 rounded-2xl border-3 border-zinc-200 dark:border-zinc-850 bg-white dark:bg-zinc-900"
          >
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-zinc-250 dark:bg-zinc-800 animate-pulse" />
              <div className="flex flex-col gap-2">
                <div className="h-6 w-32 bg-zinc-250 dark:bg-zinc-800 animate-pulse rounded" />
                <div className="h-5 w-16 bg-zinc-250 dark:bg-zinc-800 animate-pulse rounded" />
              </div>
            </div>
            <div className="h-16 w-full bg-zinc-250 dark:bg-zinc-800 animate-pulse rounded-lg" />
            <div className="flex flex-col gap-2 mt-2">
              <div className="h-4 w-24 bg-zinc-250 dark:bg-zinc-800 animate-pulse rounded" />
              <div className="flex gap-2">
                <div className="h-8 w-20 bg-zinc-250 dark:bg-zinc-800 animate-pulse rounded-full" />
                <div className="h-8 w-20 bg-zinc-250 dark:bg-zinc-800 animate-pulse rounded-full" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
