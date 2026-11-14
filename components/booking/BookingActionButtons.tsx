"use client";

import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { acknowledgeMeetingCompletionAction, cancelBookingAction } from "@/app/actions/booking";

interface BookingActionButtonsProps {
  sessionId: string;
  status: string;
  paymentStatus?: string;
  scheduledAt?: Date | string | null;
  endsAt?: Date | string | null;
  durationMinutes?: number | null;
  viewerRole?: "MEMBER" | "PROVIDER";
  canComplete?: boolean;
  canCancel?: boolean;
}

export default function BookingActionButtons({
  sessionId,
  status,
  paymentStatus,
  scheduledAt,
  endsAt,
  durationMinutes,
  viewerRole,
  canComplete: canCompleteProp,
  canCancel: canCancelProp,
}: BookingActionButtonsProps) {
  const { toast } = useToast();
  const [pending, setPending] = useState<"complete" | "cancel" | null>(null);

  const start =
    scheduledAt instanceof Date
      ? scheduledAt
      : scheduledAt
        ? new Date(scheduledAt)
        : null;
  const end =
    endsAt instanceof Date
      ? endsAt
      : endsAt
        ? new Date(endsAt)
        : start
          ? new Date(start.getTime() + (durationMinutes ?? 60) * 60_000)
          : null;

  const canCancel =
    canCancelProp ??
    ["PENDING", "PENDING_PAYMENT", "PAID", "CONFIRMED"].includes(status);

  const canComplete =
    canCompleteProp ??
    (Boolean(viewerRole) &&
      ["CONFIRMED", "PAID"].includes(status) &&
      (paymentStatus === "AUTHORIZED" || paymentStatus === "PAID") &&
      !!end &&
      end <= new Date());

  const complete = async () => {
    setPending("complete");
    try {
      const result = await acknowledgeMeetingCompletionAction(sessionId);
      if (result.error) toast(result.error, "error");
      else toast(result.completed ? "Both people confirmed the meeting. Payout review will begin after the safety window." : "Thanks. We asked the other participant to confirm attendance too.");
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
      else toast(result.refund?.reason ?? "The booking was cancelled.");
    } catch {
      toast("We could not cancel the booking.", "error");
    } finally {
      setPending(null);
    }
  };

  if (!canComplete && !canCancel) return null;

  return (
    <div className="flex flex-col sm:flex-row gap-3 pt-2">
      {canComplete && (
        <Button onClick={complete} disabled={pending !== null} size="md" className="sm:flex-1">
          <CheckCircle2 className="w-5 h-5 mr-2" aria-hidden="true" />
          {pending === "complete" ? "Saving…" : "I attended this meeting"}
        </Button>
      )}
      {canCancel && (
        <Button onClick={cancel} disabled={pending !== null} variant="danger" size="md" className="sm:flex-1">
          <XCircle className="w-5 h-5 mr-2" aria-hidden="true" />
          {pending === "cancel" ? "Cancelling…" : "Cancel booking"}
        </Button>
      )}
    </div>
  );
}
