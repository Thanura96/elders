/**
 * Controlled Session (booking) status transitions — server-side only.
 */

export const OPEN_BOOKING_STATUSES = [
  "PENDING",
  "PENDING_PAYMENT",
  "PAID",
  "CONFIRMED",
] as const;

/** Allowed transitions: from → set of to */
export const ALLOWED_STATUS_TRANSITIONS: Record<string, readonly string[]> = {
  PENDING: ["PENDING_PAYMENT", "CONFIRMED", "CANCELLED"],
  PENDING_PAYMENT: ["CONFIRMED", "PAID", "CANCELLED", "REFUND_PENDING"],
  PAID: ["CONFIRMED", "COMPLETED", "CANCELLED", "REFUND_PENDING"],
  CONFIRMED: ["COMPLETED", "CANCELLED", "REFUND_PENDING", "NO_SHOW", "DISPUTED"],
  REFUND_PENDING: ["CANCELLED", "REFUNDED"],
  COMPLETED: [],
  CANCELLED: [],
  REFUNDED: [],
  NO_SHOW: ["DISPUTED"],
  DISPUTED: ["CANCELLED", "COMPLETED"],
  ACTIVE: ["ENDED", "COMPLETED", "CANCELLED"],
  ENDED: ["COMPLETED"],
};

export function canTransitionStatus(from: string, to: string): boolean {
  const allowed = ALLOWED_STATUS_TRANSITIONS[from];
  if (!allowed) return false;
  return allowed.includes(to);
}

export function isCancellableStatus(status: string): boolean {
  return (OPEN_BOOKING_STATUSES as readonly string[]).includes(status);
}

export function isCompletableStatus(status: string): boolean {
  return status === "CONFIRMED" || status === "PAID";
}
