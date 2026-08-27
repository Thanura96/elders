"use client";

import { useState, useTransition } from "react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  markProviderPayoutFailedAction,
  markProviderPayoutPaidAction,
} from "@/app/actions/payout";

interface Props {
  payoutId: string;
  status: string;
}

export default function PayoutActions({ payoutId, status }: Props) {
  const { toast } = useToast();
  const [notes, setNotes] = useState("");
  const [pending, startTransition] = useTransition();

  if (status === "PAID") {
    return <span className="text-sm font-bold text-green-800">Paid</span>;
  }

  return (
    <div className="flex flex-col gap-2 min-w-[220px]">
      <input
        type="text"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Optional notes"
        className="rounded-lg border-2 border-zinc-300 px-3 py-2 text-sm font-semibold"
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="md"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await markProviderPayoutPaidAction({ payoutId, notes });
              if (result.error) toast(result.error, "error");
              else toast("Payout marked as paid.");
            })
          }
        >
          Mark paid
        </Button>
        <Button
          type="button"
          size="md"
          variant="outline"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await markProviderPayoutFailedAction({ payoutId, notes });
              if (result.error) toast(result.error, "error");
              else toast("Payout marked failed.");
            })
          }
        >
          Mark failed
        </Button>
      </div>
    </div>
  );
}
