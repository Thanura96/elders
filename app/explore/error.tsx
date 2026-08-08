"use client";

import React, { useEffect } from "react";
import Button from "@/components/ui/button";

export default function ExploreError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Explore page error:", error);
  }, [error]);

  return (
    <main className="flex-1 flex flex-col items-center justify-center p-12 text-center max-w-md mx-auto gap-6">
      <span className="text-7xl" role="img" aria-hidden="true">
        ⚠️
      </span>
      <h1 className="text-3xl font-extrabold text-red-700 dark:text-red-400">
        Something went wrong!
      </h1>
      <p className="text-xl font-bold text-zinc-700 dark:text-zinc-305 leading-relaxed">
        We encountered an error while searching for experts. Please check your internet connection and try again.
      </p>
      <div className="flex flex-col sm:flex-row gap-4 w-full">
        <Button onClick={() => reset()} variant="primary" size="lg" className="w-full">
          🔄 Try Again
        </Button>
        <Button href="/" variant="outline" size="lg" className="w-full">
          🏡 Go Home
        </Button>
      </div>
    </main>
  );
}
