import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  BOOKING_CURRENCY,
  getStripe,
  isStripeConfigured,
  platformFeeFor,
  priceToCents,
} from "@/lib/stripe";
import { PaymentIntentSchema } from "@/lib/validations/booking";
import { csrfErrorResponse, getClientIdentifier, hasSameOrigin } from "@/lib/security";
import { checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";
import { hasCapability } from "@/lib/capabilities";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return csrfErrorResponse();
  const session = await auth();
  if (
    !session?.user?.id ||
    (!hasCapability(session.user, "MEMBER") && session.user.role !== "ADMIN")
  ) {
    return NextResponse.json({ error: "Only members can pay for a booking." }, { status: 403 });
  }
  const rate = checkRateLimit(`payment-intent:${session.user.id}:${getClientIdentifier(request)}`, 10, 60_000);
  if (!rate.allowed) return NextResponse.json({ error: "Please wait before trying payment again." }, { status: 429, headers: rateLimitHeaders(rate.retryAfterSeconds) });
  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: "Stripe is not configured. Add the Stripe environment variables first." },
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
  if (booking.status !== "PENDING") {
    return NextResponse.json({ error: "This booking is no longer awaiting payment." }, { status: 409 });
  }
  if (!booking.price || booking.price <= 0 || !booking.topic) {
    return NextResponse.json({ error: "This booking has invalid payment details." }, { status: 400 });
  }

  const provider = await prisma.user.findFirst({
    where: { id: booking.providerId, role: "PROVIDER" },
    select: { stripeAccountId: true, stripeOnboardingComplete: true },
  });
  if (!provider?.stripeAccountId || !provider.stripeOnboardingComplete) {
    return NextResponse.json(
      { error: "The provider is not ready to accept payments." },
      { status: 409 }
    );
  }

  try {
    const stripe = getStripe();
    if (booking.stripePaymentIntentId) {
      const existing = await stripe.paymentIntents.retrieve(booking.stripePaymentIntentId);
      if (
        existing.client_secret &&
        ["requires_payment_method", "requires_confirmation", "requires_action"].includes(existing.status)
      ) {
        await prisma.session.update({
          where: { id: booking.id },
          data: { paymentStatus: "PENDING" },
        });
        return NextResponse.json({
          clientSecret: existing.client_secret,
          publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
        });
      }
      if (existing.status === "requires_capture") {
        return NextResponse.json(
          { error: "Payment has already been authorized. Your booking will update shortly." },
          { status: 409 }
        );
      }
    }

    const amount = priceToCents(booking.price);
    const paymentIntent = await stripe.paymentIntents.create(
      {
        amount,
        currency: BOOKING_CURRENCY,
        capture_method: "manual",
        automatic_payment_methods: { enabled: true },
        application_fee_amount: platformFeeFor(amount),
        transfer_data: { destination: provider.stripeAccountId },
        metadata: {
          sessionId: booking.id,
          memberId: booking.memberId,
          providerId: booking.providerId,
          topic: booking.topic,
        },
        description: `Connected meeting: ${booking.topic}`,
      },
      { idempotencyKey: `connected-booking-${booking.id}` }
    );

    await prisma.session.update({
      where: { id: booking.id },
      data: {
        stripePaymentIntentId: paymentIntent.id,
        paymentStatus: "PENDING",
      },
    });

    if (!paymentIntent.client_secret) {
      throw new Error("Stripe did not return a client secret.");
    }

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    });
  } catch (error) {
    console.error("Unable to create payment intent", error);
    return NextResponse.json(
      { error: "We could not prepare secure payment. Please try again." },
      { status: 500 }
    );
  }
}
