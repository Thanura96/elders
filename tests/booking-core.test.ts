import { describe, expect, it } from "vitest";
import {
  BOOKING_CURRENCY,
  centsToGatewayAmount,
  formatCents,
  gatewayAmountToCents,
  splitPayment,
} from "@/lib/money";
import { decideCancellationRefund } from "@/lib/booking-policy";
import { generateBookingReference, isBookingReference } from "@/lib/booking-reference";
import { rangesOverlap, hmToMinutes } from "@/lib/availability";
import { occupancyTicks } from "@/lib/booking-slots";
import {
  canTransitionStatus,
  isCancellableStatus,
  isCompletableStatus,
} from "@/lib/booking-status";
import { normalizeContactPhone } from "@/lib/validations/contact";
import { PUBLIC_PROFILE_SELECT } from "@/lib/privacy";
import { payhereCheckoutHash, payhereNotifyHash } from "@/lib/payments/providers/payhere";
import { buildPaymentOrderId } from "@/lib/payments/ledger";
import { PAYMENT_HOLD_MINUTES, isPaymentHoldExpired, paymentHoldExpiresAt } from "@/lib/booking-holds";
import { hasSameOrigin } from "@/lib/security";
import { NextRequest } from "next/server";

describe("splitPayment (fee-on-top LKR model)", () => {
  it("adds platform fee on top of provider price", () => {
    const split = splitPayment(300_000, 1000);
    expect(split.platformFeeCents).toBe(30_000);
    expect(split.providerEarningsCents).toBe(300_000);
    expect(split.totalAmountCents).toBe(330_000);
    expect(split.priceCents).toBe(300_000);
  });

  it("rejects tiny amounts", () => {
    expect(() => splitPayment(49, 1000)).toThrow();
  });
});

describe("gateway amount conversion", () => {
  it("round-trips major/minor units", () => {
    expect(centsToGatewayAmount(330_000)).toBe("3300.00");
    expect(gatewayAmountToCents("3300.00")).toBe(330_000);
  });
});

describe("PayHere currency", () => {
  it("uses LKR for booking amounts", () => {
    expect(BOOKING_CURRENCY).toBe("lkr");
    expect(formatCents(1_440_000)).toContain("LKR");
  });
});

describe("PayHere hash helpers", () => {
  it("builds stable checkout and notify hashes", () => {
    const checkout = payhereCheckoutHash({
      merchantId: "1211149",
      orderId: "Order12345",
      amount: "1000.00",
      currency: "LKR",
      merchantSecret: "secret",
    });
    expect(checkout).toMatch(/^[A-F0-9]{32}$/);

    const notify = payhereNotifyHash({
      merchantId: "1211149",
      orderId: "Order12345",
      amount: "1000.00",
      currency: "LKR",
      statusCode: "2",
      merchantSecret: "secret",
    });
    expect(notify).toMatch(/^[A-F0-9]{32}$/);
    expect(notify).not.toBe(checkout);
  });
});

describe("payment order ids", () => {
  it("builds deterministic order ids", () => {
    expect(buildPaymentOrderId("abc123")).toBe("CON-abc123");
    expect(buildPaymentOrderId("abc123", 1)).toBe("CON-abc123-r1");
  });
});

describe("payment reservation holds", () => {
  it("creates a bounded 20-minute hold and expires exactly at the boundary", () => {
    const now = new Date("2026-08-15T10:00:00.000Z");
    const expiresAt = paymentHoldExpiresAt(now);
    expect(PAYMENT_HOLD_MINUTES).toBe(20);
    expect(expiresAt.toISOString()).toBe("2026-08-15T10:20:00.000Z");
    expect(isPaymentHoldExpired(expiresAt, new Date("2026-08-15T10:19:59.999Z"))).toBe(false);
    expect(isPaymentHoldExpired(expiresAt, expiresAt)).toBe(true);
  });
});

describe("tunnel-aware request origin verification", () => {
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  function restoreAppUrl() {
    if (originalAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
  }

  it("allows the configured public tunnel origin when Next sees localhost", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://connected-dev.example";
    const request = new NextRequest("http://localhost:3000/api/payments/create", {
      method: "POST",
      headers: { origin: "https://connected-dev.example" },
    });

    expect(hasSameOrigin(request)).toBe(true);
    restoreAppUrl();
  });

  it("rejects an unrelated origin", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://connected-dev.example";
    const request = new NextRequest("http://localhost:3000/api/payments/create", {
      method: "POST",
      headers: { origin: "https://untrusted.example" },
    });

    expect(hasSameOrigin(request)).toBe(false);
    restoreAppUrl();
  });
});

describe("cancellation policy", () => {
  const scheduledAt = new Date("2026-08-20T10:00:00.000Z");

  it("full gateway refund more than 24h out for paid booking", () => {
    const decision = decideCancellationRefund({
      scheduledAt,
      paymentStatus: "PAID",
      totalAmountCents: 3300,
      fullRefundHours: 24,
      lateCancelRefundPercent: 50,
      now: new Date("2026-08-18T10:00:00.000Z"),
    });
    expect(decision.mode).toBe("gateway_refund");
    expect(decision.eligible).toBe(true);
    expect(decision.refundCents).toBe(3300);
  });

  it("partial gateway refund inside window for paid booking", () => {
    const decision = decideCancellationRefund({
      scheduledAt,
      paymentStatus: "PAID",
      totalAmountCents: 3000,
      fullRefundHours: 24,
      lateCancelRefundPercent: 50,
      now: new Date("2026-08-20T05:00:00.000Z"),
    });
    expect(decision.mode).toBe("gateway_refund");
    expect(decision.refundCents).toBe(1500);
  });

  it("cancels unpaid booking without refund", () => {
    const decision = decideCancellationRefund({
      scheduledAt,
      paymentStatus: "PENDING",
      totalAmountCents: 3000,
      fullRefundHours: 24,
      lateCancelRefundPercent: 50,
      now: new Date("2026-08-18T10:00:00.000Z"),
    });
    expect(decision.mode).toBe("none");
    expect(decision.eligible).toBe(true);
  });
});

describe("booking reference", () => {
  it("generates CON-YEAR-XXXXXX", () => {
    const ref = generateBookingReference(new Date("2026-01-01T00:00:00Z"));
    expect(isBookingReference(ref)).toBe(true);
    expect(ref.startsWith("CON-2026-")).toBe(true);
  });
});

describe("availability helpers", () => {
  it("parses HH:mm", () => {
    expect(hmToMinutes("09:30")).toBe(570);
  });

  it("detects range overlap", () => {
    const a0 = new Date("2026-08-15T10:00:00Z");
    const a1 = new Date("2026-08-15T11:00:00Z");
    const b0 = new Date("2026-08-15T10:30:00Z");
    const b1 = new Date("2026-08-15T11:30:00Z");
    expect(rangesOverlap(a0, a1, b0, b1)).toBe(true);
    expect(
      rangesOverlap(a0, a1, new Date("2026-08-15T11:00:00Z"), new Date("2026-08-15T12:00:00Z"))
    ).toBe(false);
  });
});

describe("occupancy ticks (double-booking protection)", () => {
  it("covers a 60-minute meeting in 15-minute ticks", () => {
    const start = new Date("2026-08-15T10:00:00.000Z");
    const ticks = occupancyTicks(start, 60);
    expect(ticks.map((t) => t.toISOString())).toEqual([
      "2026-08-15T10:00:00.000Z",
      "2026-08-15T10:15:00.000Z",
      "2026-08-15T10:30:00.000Z",
      "2026-08-15T10:45:00.000Z",
    ]);
  });

  it("overlaps when second booking starts mid-first", () => {
    const a = new Set(
      occupancyTicks(new Date("2026-08-15T10:00:00.000Z"), 60).map((t) => t.toISOString())
    );
    const b = occupancyTicks(new Date("2026-08-15T10:30:00.000Z"), 60).map((t) =>
      t.toISOString()
    );
    expect(b.some((t) => a.has(t))).toBe(true);
  });
});

describe("status machine", () => {
  it("allows confirm from pending payment", () => {
    expect(canTransitionStatus("PENDING_PAYMENT", "CONFIRMED")).toBe(true);
  });
  it("blocks arbitrary complete from pending", () => {
    expect(canTransitionStatus("PENDING_PAYMENT", "COMPLETED")).toBe(false);
  });
  it("cancellable and completable helpers", () => {
    expect(isCancellableStatus("CONFIRMED")).toBe(true);
    expect(isCancellableStatus("COMPLETED")).toBe(false);
    expect(isCompletableStatus("CONFIRMED")).toBe(true);
    expect(isCompletableStatus("PENDING_PAYMENT")).toBe(false);
  });
});

describe("contact privacy", () => {
  it("normalizes phone numbers", () => {
    expect(normalizeContactPhone("+94 77-123 4567")).toBe("+94771234567");
    expect(normalizeContactPhone("123")).toBeNull();
  });

  it("public profile select excludes private contact fields", () => {
    const keys = Object.keys(PUBLIC_PROFILE_SELECT);
    expect(keys).not.toContain("contactPhone");
    expect(keys).not.toContain("contactWhatsApp");
    expect(keys).not.toContain("email");
    expect(keys).not.toContain("password");
    expect(keys).not.toContain("stripeAccountId");
  });
});
