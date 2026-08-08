import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "PROVIDER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isStripeConfigured()) {
    return NextResponse.json({ configured: false, complete: false });
  }

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user?.stripeAccountId) {
    return NextResponse.json({ configured: true, connected: false, complete: false });
  }

  try {
    const account = await getStripe().accounts.retrieve(user.stripeAccountId);
    const complete = Boolean(
      !account.deleted &&
        account.details_submitted &&
        account.charges_enabled &&
        account.payouts_enabled
    );

    if (complete !== user.stripeOnboardingComplete) {
      await prisma.user.update({
        where: { id: user.id },
        data: { stripeOnboardingComplete: complete },
      });
    }

    return NextResponse.json({
      configured: true,
      connected: true,
      complete,
      chargesEnabled: !account.deleted && account.charges_enabled,
      payoutsEnabled: !account.deleted && account.payouts_enabled,
    });
  } catch (error) {
    console.error("Unable to read Stripe Connect account", error);
    return NextResponse.json(
      { error: "We could not check your Stripe account." },
      { status: 500 }
    );
  }
}
