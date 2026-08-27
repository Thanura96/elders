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
    <section className="bg-blue-50/50 border-3 border-blue-200 dark:bg-zinc-900/50 dark:border-zinc-800 p-7 rounded-3xl flex flex-col gap-5 text-left">
      <div>
        <h2 className="text-2xl font-black text-blue-950 dark:text-blue-200">Paid meetings</h2>
        <p className="text-lg font-semibold text-zinc-700 dark:text-zinc-300 mt-1">
          Set your meeting price in {currencyLabel}. Connected collects payment from members; you are
          paid manually after completed meetings.
        </p>
      </div>

      <form onSubmit={savePrice} className="flex flex-col gap-3">
        <Input
          label={`Price per meeting (${currencyLabel})`}
          inputMode="decimal"
          min="100"
          max="500000"
          step="1"
          type="number"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          helperText={`Members pay this price plus a platform fee. Minimum 100 ${currencyLabel}.`}
        />
        <Button type="submit" size="md" disabled={saving} className="w-full">
          {saving ? (
            <>
              <LoaderCircle className="w-5 h-5 animate-spin mr-2" aria-hidden="true" />
              Saving price…
            </>
          ) : (
            "Save meeting price"
          )}
        </Button>
      </form>

      <div className="border-t-2 border-blue-200 dark:border-zinc-700 pt-5 flex items-start gap-3">
        <CircleCheck className="w-7 h-7 text-green-700 shrink-0" aria-hidden="true" />
        <div>
          <h3 className="text-lg font-black text-zinc-950 dark:text-zinc-50">
            Payouts are managed by Connected
          </h3>
          <p className="text-base font-semibold text-zinc-600 dark:text-zinc-400">
            After a meeting is marked complete, an administrator releases your earnings. No Stripe
            Connect account is required.
          </p>
        </div>
      </div>
    </section>
  );
}
