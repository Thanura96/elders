import Stripe from "stripe";

export const PLATFORM_COMMISSION_RATE = 0.2;
export const BOOKING_CURRENCY = "usd";

export function isStripeConfigured() {
  return Boolean(
    process.env.STRIPE_SECRET_KEY &&
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY &&
      process.env.STRIPE_WEBHOOK_SECRET
  );
}

export function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("Stripe is not configured. Add STRIPE_SECRET_KEY to your environment.");
  }

  return new Stripe(secretKey);
}

export function priceToCents(price: number) {
  const cents = Math.round(price * 100);
  if (!Number.isSafeInteger(cents) || cents < 50) {
    throw new Error("The session price must be at least $0.50.");
  }
  return cents;
}

export function platformFeeFor(totalCents: number) {
  return Math.round(totalCents * PLATFORM_COMMISSION_RATE);
}

export function formatCurrency(amount: number, currency = BOOKING_CURRENCY) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount);
}
