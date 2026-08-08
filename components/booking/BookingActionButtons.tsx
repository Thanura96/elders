"use client";

import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cancelBookingAction, completeBookingAction } from "@/app/actions/booking";

interface BookingActionButtonsProps {
  sessionId: string;
  status: "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED";
  canComplete: boolean;
  canCancel: boolean;
}

export default function BookingActionButtons({
  sessionId,
  status,
  canComplete,
  canCancel,
}: BookingActionButtonsProps) {
  const { toast } = useToast();
  const [pending, setPending] = useState<"complete" | "cancel" | null>(null);

  const complete = async () => {
    setPending("complete");
    try {
      const result = await completeBookingAction(sessionId);
      if (result.error) toast(result.error, "error");
      else toast("Meeting completed and provider payment released.");
    } catch {
      toast("We could not complete the meeting.", "error");
    } finally {
      setPending(null);
    }
  };

  const cancel = async () => {
    setPending("cancel");
    try {
      const result = await cancelBookingAction(sessionId);
      if (result.error) toast(result.error, "error");
      else toast("The booking was cancelled.");
    } catch {
      toast("We could not cancel the booking.", "error");
    } finally {
      setPending(null);
    }
  };

  if (!canComplete && !canCancel) return null;

  return (
    <div className="flex flex-col sm:flex-row gap-3 pt-2">
      {canComplete && status === "CONFIRMED" && (
        <Button onClick={complete} disabled={pending !== null} size="md" className="sm:flex-1">
          <CheckCircle2 className="w-5 h-5 mr-2" aria-hidden="true" />
          {pending === "complete" ? "Releasing payment…" : "Mark session complete"}
        </Button>
      )}
      {canCancel && (status === "PENDING" || status === "CONFIRMED") && (
        <Button onClick={cancel} disabled={pending !== null} variant="danger" size="md" className="sm:flex-1">
          <XCircle className="w-5 h-5 mr-2" aria-hidden="true" />
          {pending === "cancel" ? "Cancelling…" : "Cancel booking"}
        </Button>
      )}
    </div>
  );
}
