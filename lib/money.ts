/** Integer-safe money helpers (no gateway imports). */

/** Default platform fee: 10% added on top of provider list price. */
export const DEFAULT_PLATFORM_FEE_BPS = Number(process.env.PLATFORM_FEE_BPS ?? "1000");
/** @deprecated Prefer DEFAULT_PLATFORM_FEE_BPS / PlatformSettings. */
export const PLATFORM_COMMISSION_RATE = DEFAULT_PLATFORM_FEE_BPS / 10_000;

/**
 * PayHere processes Connected's bookings in Sri Lankan rupees only. Keep this
 * fixed instead of allowing an environment variable or legacy database value
 * to make the UI show a currency PayHere cannot charge.
 */
export const BOOKING_CURRENCY = "lkr";

/** Minimum provider list price in minor units (LKR 100.00). */
export const MIN_PROVIDER_PRICE_CENTS = Number(process.env.MIN_PROVIDER_PRICE_CENTS ?? "10000");

export function clampBps(value: number) {
  if (!Number.isFinite(value)) return DEFAULT_PLATFORM_FEE_BPS;
  return Math.min(9_000, Math.max(0, Math.round(value)));
}

export function clampPercent(value: number) {
  if (!Number.isFinite(value)) return 50;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/**
 * Fee-on-top split (Sri Lanka marketplace model).
 * Member pays provider price + platform fee; provider earns full list price.
 */
export function splitPayment(providerPriceCents: number, platformFeeBps: number) {
  if (!Number.isSafeInteger(providerPriceCents) || providerPriceCents < MIN_PROVIDER_PRICE_CENTS) {
    throw new Error(
      `Provider price must be at least ${MIN_PROVIDER_PRICE_CENTS} minor units.`
    );
  }
  const bps = clampBps(platformFeeBps);
  const platformFeeCents = Math.floor((providerPriceCents * bps) / 10_000);
  const providerEarningsCents = providerPriceCents;
  const totalAmountCents = providerPriceCents + platformFeeCents;
  if (platformFeeCents < 0 || totalAmountCents < providerPriceCents) {
    throw new Error("Invalid fee calculation.");
  }
  return {
    priceCents: providerPriceCents,
    platformFeeCents,
    providerEarningsCents,
    totalAmountCents,
  };
}

/** Major units → minor units. */
export function priceToCents(price: number) {
  const cents = Math.round(price * 100);
  if (!Number.isSafeInteger(cents) || cents < MIN_PROVIDER_PRICE_CENTS) {
    throw new Error(
      `The meeting price must be at least ${(MIN_PROVIDER_PRICE_CENTS / 100).toFixed(2)}.`
    );
  }
  return cents;
}

export function centsToMajor(cents: number) {
  return cents / 100;
}

/** Format major units for display. */
export function formatCurrency(amountMajor: number, currency = BOOKING_CURRENCY) {
  const code = currency.toUpperCase();
  try {
    return new Intl.NumberFormat(code === "LKR" ? "en-LK" : "en-US", {
      style: "currency",
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amountMajor);
  } catch {
    return `${code} ${amountMajor.toFixed(2)}`;
  }
}

export function formatCents(cents: number, currency = BOOKING_CURRENCY) {
  return formatCurrency(centsToMajor(cents), currency);
}

/** Minor units → gateway amount string (e.g. "3300.00"). */
export function centsToGatewayAmount(cents: number) {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new Error("Invalid amount.");
  }
  return (cents / 100).toFixed(2);
}

/** Gateway amount string → minor units. */
export function gatewayAmountToCents(amount: string | number) {
  const major = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(major)) throw new Error("Invalid gateway amount.");
  return Math.round(major * 100);
}
