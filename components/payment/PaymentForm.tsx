"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe as StripeJs } from "@stripe/stripe-js";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

interface PaymentFormProps {
  sessionId: string;
  amountLabel: string;
}

interface CheckoutFormProps {
  amountLabel: string;
  sessionId: string;
}

function CheckoutForm({ amountLabel, sessionId }: CheckoutFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");

  const submitPayment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!stripe || !elements) return;

    setSubmitting(true);
    setMessage("");
    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/payments/${sessionId}?payment=returning`,
        },
        redirect: "if_required",
      });

      if (error) {
        setMessage(error.message ?? "Your payment could not be authorized.");
        return;
      }

      if (paymentIntent?.status === "requires_capture") {
        toast("Payment authorized. Your booking will be confirmed in a moment.");
        router.push("/dashboard?booking=confirmed");
        return;
      }

      setMessage("Your payment needs a moment to finish. Please check your dashboard shortly.");
      router.refresh();
    } catch {
      setMessage("We could not submit your payment. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submitPayment} className="flex flex-col gap-6">
      <PaymentElement options={{ layout: "tabs" }} />
      {message && (
        <p className="p-4 rounded-xl border-2 border-red-600 bg-red-50 text-red-800 font-bold text-lg" role="alert">
          {message}
        </p>
      )}
      <Button type="submit" size="lg" disabled={!stripe || submitting} className="w-full">
        {submitting ? (
          <LoaderCircle className="w-6 h-6 animate-spin mr-2" aria-hidden="true" />
        ) : (
          <LockKeyhole className="w-6 h-6 mr-2" aria-hidden="true" />
        )}
        {submitting ? "Authorizing payment…" : `Authorize ${amountLabel}`}
      </Button>
      <p className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 text-center">
        Your payment is securely handled by Stripe. It is authorized now and captured only after the session is completed.
      </p>
    </form>
  );
}

export default function PaymentForm({ sessionId, amountLabel }: PaymentFormProps) {
  const [stripePromise, setStripePromise] = useState<PromiseLike<StripeJs | null> | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const createIntent = async () => {
      try {
        const response = await fetch("/api/stripe/payment-intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
        const result = await response.json();
        if (!response.ok || !result.clientSecret || !result.publishableKey) {
          throw new Error(result.error ?? "We could not prepare secure payment.");
        }
        if (!cancelled) {
          setStripePromise(loadStripe(result.publishableKey));
          setClientSecret(result.clientSecret);
        }
      } catch (paymentError) {
        if (!cancelled) {
          setError(
            paymentError instanceof Error
              ? paymentError.message
              : "We could not prepare secure payment."
          );
        }
      }
    };
    createIntent();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  if (error) {
    return (
      <div className="p-5 rounded-2xl border-3 border-red-600 bg-red-50 text-red-900" role="alert">
        <p className="text-xl font-black">Secure payment is unavailable</p>
        <p className="text-lg font-semibold mt-2">{error}</p>
      </div>
    );
  }

  if (!stripePromise || !clientSecret) {
    return (
      <div className="flex items-center gap-3 p-6 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border-2 border-zinc-300 dark:border-zinc-700" role="status">
        <LoaderCircle className="w-7 h-7 text-blue-800 animate-spin" aria-hidden="true" />
        <p className="text-lg font-bold text-zinc-700 dark:text-zinc-300">Preparing secure payment…</p>
      </div>
    );
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: {
          theme: "stripe",
          variables: {
            colorPrimary: "#1d4ed8",
            borderRadius: "12px",
            fontSizeBase: "18px",
          },
        },
      }}
    >
      <CheckoutForm amountLabel={amountLabel} sessionId={sessionId} />
    </Elements>
  );
}
