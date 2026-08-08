"use client";

import { useState } from "react";
import { CreditCard, CircleCheck, ExternalLink, LoaderCircle } from "lucide-react";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateExpertPricingAction } from "@/app/actions/booking";

interface ExpertBookingSettingsProps {
  initialPrice: number | null;
  initiallyConnected: boolean;
  initiallyComplete: boolean;
}

export default function ExpertBookingSettings({
  initialPrice,
  initiallyConnected,
  initiallyComplete,
}: ExpertBookingSettingsProps) {
  const { toast } = useToast();
  const [price, setPrice] = useState(initialPrice?.toString() ?? "");
  const [saving, setSaving] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState(initiallyConnected);
  const [complete, setComplete] = useState(initiallyComplete);

  const savePrice = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = Number(price);
    setSaving(true);
    try {
      const result = await updateExpertPricingAction(value);
      if (result.error) {
        toast(result.error, "error");
      } else {
        toast("Your session price has been saved.");
      }
    } catch {
      toast("We could not save your session price.", "error");
    } finally {
      setSaving(false);
    }
  };

  const connectStripe = async () => {
    setConnecting(true);
    try {
      const response = await fetch("/api/stripe/connect/account", { method: "POST" });
      const result = await response.json();
      if (!response.ok || !result.url) {
        toast(result.error ?? "We could not start Stripe onboarding.", "error");
        return;
      }
      setConnected(true);
      window.location.assign(result.url);
    } catch {
      toast("We could not connect to Stripe. Please try again.", "error");
    } finally {
      setConnecting(false);
    }
  };

  const refreshStatus = async () => {
    try {
      const response = await fetch("/api/stripe/connect/status", { cache: "no-store" });
      const result = await response.json();
      if (response.ok) {
        setConnected(Boolean(result.connected));
        setComplete(Boolean(result.complete));
      }
    } catch {
      // The stored server state remains visible when a status refresh is unavailable.
    }
  };

  return (
    <section className="bg-blue-50/50 border-3 border-blue-200 dark:bg-zinc-900/50 dark:border-zinc-800 p-7 rounded-3xl flex flex-col gap-5 text-left">
      <div>
        <h2 className="text-2xl font-black text-blue-950 dark:text-blue-200">Paid bookings</h2>
        <p className="text-lg font-semibold text-zinc-700 dark:text-zinc-300 mt-1">
          Set a clear session price, then connect Stripe to receive payouts safely.
        </p>
      </div>

      <form onSubmit={savePrice} className="flex flex-col gap-3">
        <Input
          label="Price per session (USD)"
          inputMode="decimal"
          min="5"
          max="2000"
          step="0.01"
          type="number"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          helperText="Elders will see this price before booking. Minimum $5."
        />
        <Button type="submit" size="md" disabled={saving} className="w-full">
          {saving ? "Saving price…" : "Save session price"}
        </Button>
      </form>

      <div className="border-t-2 border-blue-200 dark:border-zinc-700 pt-5 flex flex-col gap-3">
        <div className="flex items-center gap-3">
          {complete ? (
            <CircleCheck className="w-7 h-7 text-green-700 shrink-0" aria-hidden="true" />
          ) : (
            <CreditCard className="w-7 h-7 text-blue-800 dark:text-blue-300 shrink-0" aria-hidden="true" />
          )}
          <div>
            <h3 className="text-lg font-black text-zinc-950 dark:text-zinc-50">
              {complete ? "Stripe payouts are ready" : connected ? "Finish Stripe setup" : "Connect Stripe"}
            </h3>
            <p className="text-base font-semibold text-zinc-600 dark:text-zinc-400">
              {complete
                ? "You can accept bookings and receive 80% of each completed session."
                : "Stripe securely verifies your details and sends your payouts."}
            </p>
          </div>
        </div>
        {!complete && (
          <Button onClick={connectStripe} disabled={connecting} size="md" className="w-full">
            {connecting ? (
              <LoaderCircle className="w-5 h-5 animate-spin mr-2" aria-hidden="true" />
            ) : (
              <ExternalLink className="w-5 h-5 mr-2" aria-hidden="true" />
            )}
            {connected ? "Continue Stripe setup" : "Connect Stripe for payouts"}
          </Button>
        )}
        {connected && !complete && (
          <button
            type="button"
            onClick={refreshStatus}
            className="text-blue-800 dark:text-blue-300 underline font-bold text-base self-start focus:outline-none focus:ring-4 focus:ring-amber-500/80 rounded"
          >
            Check setup status
          </button>
        )}
      </div>
    </section>
  );
}
