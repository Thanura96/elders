"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, RefreshCw } from "lucide-react";
import Button from "@/components/ui/button";

/** Browser return URLs are never trusted; this only refreshes the server view while the verified webhook arrives. */
export default function PaymentConfirmationWaiter() {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (attempt >= 6) return;
    const timer = window.setTimeout(() => {
      setAttempt((value) => value + 1);
      router.refresh();
    }, 2_500);
    return () => window.clearTimeout(timer);
  }, [attempt, router]);

  return (
    <div className="rounded-xl border border-[#c8dfdc] bg-[#e5f1ef] p-5" role="status" aria-live="polite">
      {attempt < 6 ? (
        <LoaderCircle className="h-6 w-6 animate-spin text-[#174b51]" aria-hidden="true" />
      ) : (
        <RefreshCw className="h-6 w-6 text-[#174b51]" aria-hidden="true" />
      )}
      <p className="mt-3 text-xl font-extrabold text-zinc-900">Checking your secure payment</p>
      <p className="mt-1 text-base leading-6 text-zinc-700">
        PayHere is confirming the payment with Connected. Please do not pay again or close this page yet.
      </p>
      {attempt >= 6 && (
        <Button type="button" variant="outline" className="mt-4" onClick={() => router.refresh()}>
          Check payment status
        </Button>
      )}
    </div>
  );
}
