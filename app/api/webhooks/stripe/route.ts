import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";

export const runtime = "nodejs";

async function markPaymentAuthorized(paymentIntent: Stripe.PaymentIntent) {
  const booking = await prisma.session.findUnique({
    where: { stripePaymentIntentId: paymentIntent.id },
  });
  if (!booking || !booking.scheduledAt) return;

  const changed = await prisma.session.updateMany({
    where: { id: booking.id, status: "PENDING" },
    data: {
      status: "CONFIRMED",
      paymentStatus: "AUTHORIZED",
      paymentAuthorizedAt: new Date(),
    },
  });

  if (changed.count) {
    await prisma.notification.createMany({
      data: [
        {
          userId: booking.memberId,
          type: "BOOKING_CONFIRMED",
          title: "Your session is confirmed",
          body: "Your payment is authorized and your paid session is confirmed.",
          sessionId: booking.id,
        },
        {
          userId: booking.providerId,
          type: "BOOKING_CONFIRMED",
          title: "New paid session confirmed",
          body: "An elder's payment is authorized for the scheduled session.",
          sessionId: booking.id,
        },
      ],
    });
  }
}

async function markPaymentReleased(paymentIntent: Stripe.PaymentIntent) {
  const booking = await prisma.session.findUnique({
    where: { stripePaymentIntentId: paymentIntent.id },
  });
  if (!booking || !booking.scheduledAt) return;

  const releasedAt = new Date();
  const changed = await prisma.session.updateMany({
    where: { id: booking.id, paymentStatus: { not: "RELEASED" } },
    data: {
      status: "COMPLETED",
      completedAt: booking.completedAt ?? releasedAt,
      paymentStatus: "RELEASED",
      paymentReleasedAt: releasedAt,
    },
  });

  if (changed.count) {
    await prisma.notification.createMany({
      data: [
        {
          userId: booking.memberId,
          type: "PAYMENT_RELEASED",
          title: "Payment released",
          body: "Your session payment has been released to the expert.",
          sessionId: booking.id,
        },
        {
          userId: booking.providerId,
          type: "PAYMENT_RELEASED",
          title: "Earnings released",
          body: "Your session earnings have been released through Stripe.",
          sessionId: booking.id,
        },
      ],
    });
  }
}

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!webhookSecret || !signature) {
    return NextResponse.json({ error: "Webhook signature is missing." }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, webhookSecret);
  } catch (error) {
    console.error("Stripe webhook signature verification failed", error);
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "payment_intent.amount_capturable_updated":
        await markPaymentAuthorized(event.data.object as Stripe.PaymentIntent);
        break;
      case "payment_intent.succeeded":
        await markPaymentReleased(event.data.object as Stripe.PaymentIntent);
        break;
      case "payment_intent.payment_failed": {
        const intent = event.data.object as Stripe.PaymentIntent;
        await prisma.session.updateMany({
          where: { stripePaymentIntentId: intent.id, status: "PENDING" },
          data: { paymentStatus: "FAILED" },
        });
        break;
      }
      case "payment_intent.canceled": {
        const intent = event.data.object as Stripe.PaymentIntent;
        const booking = await prisma.session.findUnique({
          where: { stripePaymentIntentId: intent.id },
        });
        if (booking && booking.status === "PENDING") {
          await prisma.$transaction([
            prisma.session.update({
              where: { id: booking.id },
              data: {
                status: "CANCELLED",
                cancelledAt: new Date(),
                paymentStatus: "FAILED",
              },
            }),
            prisma.bookingSlot.deleteMany({ where: { sessionId: booking.id } }),
          ]);
        }
        break;
      }
      case "account.updated": {
        const account = event.data.object as Stripe.Account;
        if (!account.deleted) {
          await prisma.user.updateMany({
            where: { stripeAccountId: account.id },
            data: {
              stripeOnboardingComplete: Boolean(
                account.details_submitted && account.charges_enabled && account.payouts_enabled
              ),
            },
          });
        }
        break;
      }
      default:
        break;
    }
  } catch (error) {
    console.error(`Stripe webhook handling failed for ${event.type}`, error);
    return NextResponse.json({ error: "Webhook handling failed." }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
