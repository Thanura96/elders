import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPaymentGateway } from "@/lib/payments";
import { confirmBookingFromVerifiedPayment } from "@/lib/payments/confirm";
import { recordPaymentEvent } from "@/lib/payments/ledger";
import { BOOKING_CURRENCY } from "@/lib/money";

export const runtime = "nodejs";

async function parsePayload(request: NextRequest): Promise<Record<string, unknown>> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const json = await request.json().catch(() => null);
    return json && typeof json === "object" ? (json as Record<string, unknown>) : {};
  }
  const form = await request.formData().catch(() => null);
  if (!form) return {};
  const payload: Record<string, unknown> = {};
  form.forEach((value, key) => {
    payload[key] = typeof value === "string" ? value : value.name;
  });
  return payload;
}

/**
 * PayHere server notify URL — source of truth for payment success.
 * Never trust the browser return URL alone.
 */
export async function POST(request: NextRequest) {
  const payload = await parsePayload(request);
  const gateway = getPaymentGateway("PAYHERE");

  let verification;
  try {
    verification = await gateway.verifyPayment({ payload, headers: request.headers });
  } catch (error) {
    console.error("PayHere verify failed", error);
    return NextResponse.json({ error: "Verification failed." }, { status: 400 });
  }

  const orderId = verification.orderId;
  if (!orderId) {
    return NextResponse.json({ error: "Missing order id." }, { status: 400 });
  }

  const booking = await prisma.session.findFirst({
    where: {
      OR: [{ paymentOrderId: orderId }, { id: String(payload.custom_1 ?? "") }],
    },
  });

  if (!booking) {
    console.error("PayHere notify for unknown order", orderId);
    return NextResponse.json({ error: "Unknown order." }, { status: 404 });
  }

  if (verification.status === "FAILED" || verification.status === "CANCELED") {
    await recordPaymentEvent({
      gatewayEventId: verification.eventId,
      bookingId: booking.id,
      provider: "PAYHERE",
      orderId,
      externalId: verification.externalId,
      amountCents: verification.amountCents,
      currency: verification.currency || booking.currency || BOOKING_CURRENCY,
      status: verification.status === "CANCELED" ? "CANCELED" : "FAILED",
      rawType: "payhere.notify",
    });
    await prisma.session.updateMany({
      where: {
        id: booking.id,
        status: { in: ["PENDING", "PENDING_PAYMENT"] },
      },
      data: { paymentStatus: "FAILED" },
    });
    return NextResponse.json({ received: true });
  }

  if (verification.status === "PENDING") {
    await recordPaymentEvent({
      gatewayEventId: verification.eventId,
      bookingId: booking.id,
      provider: "PAYHERE",
      orderId,
      externalId: verification.externalId,
      amountCents: verification.amountCents,
      currency: verification.currency || booking.currency || BOOKING_CURRENCY,
      status: "PENDING",
      rawType: "payhere.notify",
    });
    return NextResponse.json({ received: true });
  }

  try {
    await confirmBookingFromVerifiedPayment({
      bookingId: booking.id,
      orderId,
      verification,
      provider: "PAYHERE",
    });
  } catch (error) {
    console.error("PayHere confirm failed", error);
    return NextResponse.json({ error: "Confirm failed." }, { status: 500 });
  }

  // PayHere expects a 200 response body of "OK" for some integrations.
  return new NextResponse("OK", { status: 200 });
}
