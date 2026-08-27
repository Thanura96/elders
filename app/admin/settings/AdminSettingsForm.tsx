"use client";

import { useState, useTransition } from "react";
import Button from "@/components/ui/button";
import { updatePlatformSettingsAction } from "@/app/actions/admin";
import { useToast } from "@/components/ui/toast";

export default function AdminSettingsForm({
  initial,
}: {
  initial: {
    platformFeeBps: number;
    fullRefundHours: number;
    lateCancelRefundPercent: number;
    currency: string;
  };
}) {
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [platformFeeBps, setPlatformFeeBps] = useState(initial.platformFeeBps);
  const [fullRefundHours, setFullRefundHours] = useState(initial.fullRefundHours);
  const [lateCancelRefundPercent, setLateCancelRefundPercent] = useState(
    initial.lateCancelRefundPercent
  );
  const [currency, setCurrency] = useState(initial.currency);

  return (
    <form
      className="flex flex-col gap-4 p-6 rounded-3xl border-3 border-zinc-300 bg-white"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const result = await updatePlatformSettingsAction({
            platformFeeBps,
            fullRefundHours,
            lateCancelRefundPercent,
            currency,
          });
          if (result.error) toast(result.error, "error");
          else toast("Settings saved.");
        });
      }}
    >
      <label className="flex flex-col gap-1 font-bold">
        Platform fee (basis points added on top of provider price, 1000 = 10%)
        <input
          type="number"
          min={0}
          max={9000}
          value={platformFeeBps}
          onChange={(e) => setPlatformFeeBps(Number(e.target.value))}
          className="min-h-[48px] rounded-xl border-2 border-zinc-400 px-3"
        />
      </label>
      <label className="flex flex-col gap-1 font-bold">
        Full refund if cancelled at least N hours before
        <input
          type="number"
          min={0}
          value={fullRefundHours}
          onChange={(e) => setFullRefundHours(Number(e.target.value))}
          className="min-h-[48px] rounded-xl border-2 border-zinc-400 px-3"
        />
      </label>
      <label className="flex flex-col gap-1 font-bold">
        Late cancellation refund percent
        <input
          type="number"
          min={0}
          max={100}
          value={lateCancelRefundPercent}
          onChange={(e) => setLateCancelRefundPercent(Number(e.target.value))}
          className="min-h-[48px] rounded-xl border-2 border-zinc-400 px-3"
        />
      </label>
      <label className="flex flex-col gap-1 font-bold">
        Currency (ISO code — use lkr)
        <input
          value={currency}
          onChange={(e) => setCurrency(e.target.value.toLowerCase())}
          className="min-h-[48px] rounded-xl border-2 border-zinc-400 px-3"
        />
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}
