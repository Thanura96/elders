"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import Button from "@/components/ui/button";

interface PaymentFormProps {
  sessionId: string;
  amountLabel: string;
}

export default function PaymentForm({ sessionId }: PaymentFormProps) {
  const [error, setError] = useState("");
  const [preparing, setPreparing] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checkout, setCheckout] = useState<{
    formAction?: string;
    formFields?: Record<string, string>;
    redirectUrl?: string;
  } | null>(null);
  const autoSubmitted = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const createPayment = async () => {
      try {
        const response = await fetch("/api/payments/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error ?? "We could not prepare secure payment.");
        }
        if (!cancelled) {
          setCheckout({
            formAction: result.formAction,
            formFields: result.formFields,
            redirectUrl: result.redirectUrl,
          });
        }
      } catch (paymentError) {
        if (!cancelled) {
          setError(
            paymentError instanceof Error
              ? paymentError.message
              : "We could not prepare secure payment."
          );
        }
      } finally {
        if (!cancelled) setPreparing(false);
      }
    };
    createPayment();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  useEffect(() => {
    if (!checkout?.formAction || !checkout.formFields || autoSubmitted.current) return;
    autoSubmitted.current = true;
    const form = document.getElementById("payhere-checkout-form") as HTMLFormElement | null;
    form?.submit();
  }, [checkout]);

  const payNow = () => {
    if (!checkout) return;
    setSubmitting(true);
    if (checkout.redirectUrl && !checkout.formAction) {
      window.location.assign(checkout.redirectUrl);
      return;
    }
    const form = document.getElementById("payhere-checkout-form") as HTMLFormElement | null;
    form?.submit();
  };

  if (error) {
    return (
      <div className="p-5 rounded-2xl border-3 border-red-600 bg-red-50 text-red-900" role="alert">
        <p className="text-xl font-black">Secure payment is unavailable</p>
        <p className="text-lg font-semibold mt-2">{error}</p>
      </div>
    );
  }

  if (preparing || !checkout) {
    return (
      <div
        className="flex items-center gap-3 rounded-xl border border-stone-200 bg-[#f8f7f4] p-5"
        role="status"
      >
        <LoaderCircle className="w-6 h-6 animate-spin text-[#1d5c63]" aria-hidden="true" />
        <p className="text-base font-semibold text-zinc-700">Preparing secure payment…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {checkout.formAction && checkout.formFields && (
        <form id="payhere-checkout-form" method="POST" action={checkout.formAction} className="hidden">
          {Object.entries(checkout.formFields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
        </form>
      )}
      <p className="text-base leading-6 text-zinc-700">
        You will be redirected to PayHere to complete payment securely. Your booking stays unconfirmed
        until PayHere notifies Connected.
      </p>
      <Button type="button" size="lg" disabled={submitting} className="w-full" onClick={payNow}>
        {submitting ? (
          <LoaderCircle className="w-6 h-6 animate-spin mr-2" aria-hidden="true" />
        ) : (
          <LockKeyhole className="w-6 h-6 mr-2" aria-hidden="true" />
        )}
        {submitting ? "Redirecting…" : "Pay Securely"}
      </Button>
    </div>
  );
}
