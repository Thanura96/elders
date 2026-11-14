"use client";

import { useState } from "react";
import { CircleCheck, LoaderCircle } from "lucide-react";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateProviderPricingAction } from "@/app/actions/booking";

interface ProviderBookingSettingsProps {
  initialPrice: number | null;
  currencyLabel?: string;
}

export default function ProviderBookingSettings({
  initialPrice,
  currencyLabel = "LKR",
}: ProviderBookingSettingsProps) {
  const { toast } = useToast();
  const [price, setPrice] = useState(initialPrice?.toString() ?? "");
  const [saving, setSaving] = useState(false);
  const hasPrice = Number(price) >= 100;

  const savePrice = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = Number(price);
    setSaving(true);
    try {
      const result = await updateProviderPricingAction(value);
      if (result.error) {
        toast(result.error, "error");
      } else {
        toast("Your meeting price has been saved.");
      }
    } catch {
      toast("We could not save your meeting price.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="flex flex-col gap-6 rounded-2xl border border-[#c8dfdc] bg-[#e5f1ef] p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.12em] text-[#c66d3d]">Provider setup</p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-zinc-900">Set up paid meetings</h2>
          <p className="mt-2 max-w-2xl text-base leading-6 text-zinc-700">
            Choose one clear price for your standard meeting. Members see the full total, including the platform fee, before they pay.
          </p>
        </div>
        <span className={`inline-flex shrink-0 items-center gap-2 self-start rounded-full px-3 py-2 text-sm font-extrabold ${hasPrice ? "bg-white text-[#174b51]" : "bg-[#fff0e8] text-[#924620]"}`}>
          <CircleCheck className="h-4 w-4" aria-hidden="true" />
          {hasPrice ? "Price set" : "Price needed"}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2" aria-label="Provider booking setup">
        <div className="flex items-start gap-3 rounded-xl border border-white/80 bg-white/70 p-4">
          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-extrabold ${hasPrice ? "bg-[#1d5c63] text-white" : "bg-stone-200 text-zinc-500"}`}>{hasPrice ? <CircleCheck className="h-4 w-4" aria-hidden="true" /> : "1"}</span>
          <div><p className="font-bold text-zinc-900">Choose your price</p><p className="mt-1 text-sm leading-5 text-zinc-600">Minimum {currencyLabel} 100 per meeting.</p></div>
        </div>
        <div className="flex items-start gap-3 rounded-xl border border-white/80 bg-white/70 p-4">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-stone-200 text-sm font-extrabold text-zinc-500">2</span>
          <div><p className="font-bold text-zinc-900">Open your calendar</p><p className="mt-1 text-sm leading-5 text-zinc-600">Add the recurring times when you can meet.</p></div>
        </div>
      </div>

      <form onSubmit={savePrice} className="rounded-xl border border-stone-200 bg-white p-4 sm:p-5">
        <Input
          label={`Your price per meeting (${currencyLabel})`}
          inputMode="decimal"
          min="100"
          max="500000"
          step="1"
          type="number"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          helperText="Members pay this amount plus the clearly shown platform fee."
        />
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <Button type="submit" size="md" disabled={saving} className="sm:flex-1">
            {saving ? <><LoaderCircle className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />Saving price…</> : "Save meeting price"}
          </Button>
          <Button href="/schedule" type="button" variant="outline" size="md" className="sm:flex-1">
            Set availability
          </Button>
        </div>
      </form>

      <div className="flex items-start gap-3 border-t border-[#c8dfdc] pt-5">
        <CircleCheck className="h-6 w-6 shrink-0 text-[#1d5c63]" aria-hidden="true" />
        <p className="text-sm leading-6 text-zinc-700">After a meeting is completed, Connected manages your payout. You do not need to connect a separate payment account.</p>
      </div>
    </section>
  );
}
