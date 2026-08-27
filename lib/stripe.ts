/**
 * @deprecated Import from `@/lib/money` instead. Kept briefly so older docs/scripts resolve.
 * Stripe SDK has been removed — Sri Lanka payment gateways use `@/lib/payments`.
 */
export {
  BOOKING_CURRENCY,
  DEFAULT_PLATFORM_FEE_BPS,
  PLATFORM_COMMISSION_RATE,
  priceToCents,
  centsToMajor,
  formatCurrency,
  formatCents,
  splitPayment,
} from "@/lib/money";

/** @deprecated Use splitPayment platformFeeCents. */
export function platformFeeFor(totalCents: number, bps = Number(process.env.PLATFORM_FEE_BPS ?? "1000")) {
  return Math.floor((totalCents * bps) / 10_000);
}

export function isStripeConfigured() {
  return false;
}

export function getStripe(): never {
  throw new Error("Stripe has been removed. Use the payment gateway abstraction in @/lib/payments.");
}
