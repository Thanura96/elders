import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BOOKING_CURRENCY } from "@/lib/money";
import {
  getConfiguredPaymentProvider,
  getPaymentGateway,
  isPaymentConfigured,
  PaymentGatewayError,
} from "@/lib/payments";
import { buildPaymentOrderId, recordPaymentEvent } from "@/lib/payments/ledger";
import { PaymentIntentSchema } from "@/lib/validations/booking";
import { csrfErrorResponse, getClientIdentifier, hasSameOrigin } from "@/lib/security";
import { checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { hasCapability } from "@/lib/capabilities";
import { getPlatformSettings } from "@/lib/platform";
import { isPaymentHoldExpired, paymentHoldExpiresAt, releaseExpiredPaymentHolds } from "@/lib/booking-holds";

export const runtime = "nodejs";

function appOrigin(request: NextRequest) {
  return process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return csrfErrorResponse();
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Only members can pay for a booking." }, { status: 403 });
  }

  const rate = checkRateLimit(
    `payment-create:${session.user.id}:${getClientIdentifier(request)}`,
    10,
    60_000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Please wait before trying payment again." },
      { status: 429, headers: rateLimitHeaders(rate.retryAfterSeconds) }
    );
  }

  if (!isPaymentConfigured()) {
    return NextResponse.json(
      { error: "Payments are not configured. Add PayHere environment variables first." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = PaymentIntentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "A valid booking is required." }, { status: 400 });
  }

  const booking = await prisma.session.findUnique({ where: { id: parsed.data.sessionId } });
  if (!booking || !booking.scheduledAt || booking.memberId !== session.user.id) {
    return NextResponse.json({ error: "Booking not found." }, { status: 404 });
  }
  if (!["PENDING", "PENDING_PAYMENT"].includes(booking.status)) {
    return NextResponse.json(
      { error: "This booking is no longer awaiting payment." },
      { status: 409 }
    );
  }
  if (isPaymentHoldExpired(booking.paymentExpiresAt)) {
    await releaseExpiredPaymentHolds();
    return NextResponse.json(
      { error: "This payment window expired. Please choose another available time." },
      { status: 410 }
    );
  }

  const amount =
    booking.totalAmountCents ??
    booking.priceCents ??
    (booking.price && booking.price > 0 ? Math.round(booking.price * 100) : 0);
  if (amount < 50 || !booking.topic) {
    return NextResponse.json({ error: "This booking has invalid payment details." }, { status: 400 });
  }

  const member = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { accountStatus: true, email: true, name: true, contactPhone: true, role: true, capabilities: true },
  });
  if (!member || member.accountStatus !== "ACTIVE" || (!hasCapability(member, "MEMBER") && member.role !== "ADMIN")) {
    return NextResponse.json({ error: "Your account cannot make payments." }, { status: 403 });
  }

  const settings = await getPlatformSettings();
  // The saved platform setting is canonical. This also lets an unfinished
  // legacy USD booking be paid through PayHere in LKR.
  const currency = (settings.currency || BOOKING_CURRENCY).toLowerCase();
  if (currency !== "lkr") {
    return NextResponse.json(
      { error: "Only LKR payments are supported. Update platform currency to LKR." },
      { status: 409 }
    );
  }

  const provider = getConfiguredPaymentProvider();
  const gateway = getPaymentGateway(provider);
  const origin = appOrigin(request);
  const orderId =
    booking.paymentOrderId && booking.paymentStatus === "PENDING"
      ? booking.paymentOrderId
      : buildPaymentOrderId(booking.id, booking.paymentOrderId ? 1 : 0);
  const paymentExpiresAt = booking.paymentExpiresAt ?? paymentHoldExpiresAt();

  try {
    const checkout = await gateway.createPayment({
      bookingId: booking.id,
      orderId,
      amountCents: amount,
      currency,
      customer: {
        email: member.email,
        name: member.name,
        phone: member.contactPhone,
      },
      description: `Connected meeting ${booking.meetingRef}: ${booking.topic}`,
      returnUrl: `${origin}/payments/${booking.id}?payment=returning`,
      cancelUrl: `${origin}/payments/${booking.id}?payment=cancelled`,
      notifyUrl: `${origin}/api/webhooks/payhere`,
      metadata: {
        bookingReference: booking.meetingRef,
        memberId: booking.memberId,
        providerId: booking.providerId,
      },
    });

    await prisma.session.update({
      where: { id: booking.id },
      data: {
        paymentOrderId: orderId,
        paymentProvider: provider,
        paymentStatus: "PENDING",
        status: "PENDING_PAYMENT",
        currency,
        paymentExpiresAt,
      },
    });

    await recordPaymentEvent({
      gatewayEventId: `create:${orderId}`,
      bookingId: booking.id,
      provider,
      orderId,
      amountCents: amount,
      currency,
      status: "PENDING",
      rawType: "payment.create",
    }).catch(() => ({ created: false }));

    return NextResponse.json({
      provider: checkout.provider,
      orderId: checkout.orderId,
      redirectUrl: checkout.redirectUrl,
      formAction: checkout.formAction,
      formFields: checkout.formFields,
      bookingReference: booking.meetingRef,
      amountCents: amount,
      currency,
      paymentExpiresAt: paymentExpiresAt.toISOString(),
    });
  } catch (error) {
    console.error("Unable to create payment", error);
    const message =
      error instanceof PaymentGatewayError
        ? error.message
        : "We could not prepare secure payment. Please try again.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
