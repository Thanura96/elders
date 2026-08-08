import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { csrfErrorResponse, getClientIdentifier, hasSameOrigin } from "@/lib/security";
import { checkRateLimit, rateLimitHeaders } from "@/lib/rate-limit";

export const runtime = "nodejs";

function appUrl(request: NextRequest) {
  return process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return csrfErrorResponse();
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "PROVIDER" && !(session.user.capabilities || []).includes("PROVIDER")) {
    return NextResponse.json({ error: "Only providers can connect a payout account." }, { status: 403 });
  }
  const rate = checkRateLimit(`stripe-connect:${session.user.id}:${getClientIdentifier(request)}`, 5, 60 * 60 * 1000);
  if (!rate.allowed) return NextResponse.json({ error: "Please wait before trying Stripe setup again." }, { status: 429, headers: rateLimitHeaders(rate.retryAfterSeconds) });
  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: "Stripe is not configured. Add the Stripe environment variables first." },
      { status: 503 }
    );
  }

  try {
    const stripe = getStripe();
    const user = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    let accountId = user.stripeAccountId;
    if (!accountId) {
      const account = await stripe.accounts.create({
        type: "express",
        email: user.email,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        metadata: { userId: user.id },
      });
      accountId = account.id;
      await prisma.user.update({
        where: { id: user.id },
        data: { stripeAccountId: accountId, stripeOnboardingComplete: false },
      });
    }

    const origin = appUrl(request);
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${origin}/dashboard?stripe=refresh`,
      return_url: `${origin}/dashboard?stripe=complete`,
      type: "account_onboarding",
    });

    return NextResponse.json({ url: accountLink.url });
  } catch (error) {
    console.error("Unable to create Stripe Connect onboarding link", error);
    return NextResponse.json(
      { error: "We could not start Stripe onboarding. Please try again." },
      { status: 500 }
    );
  }
}
