import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import BookingForm from "@/components/booking/BookingForm";
import Button from "@/components/ui/button";
import { formatCents, BOOKING_CURRENCY, splitPayment } from "@/lib/money";
import { hasCapability } from "@/lib/capabilities";
import { getPlatformSettings } from "@/lib/platform";
import { isEitherBlocked } from "@/lib/blocking";
import { PUBLIC_PROFILE_SELECT, toPublicProfile } from "@/lib/privacy";
import { isPaymentConfigured } from "@/lib/payments";

interface BookingPageProps {
  params: Promise<{ providerId: string }>;
}

export default async function BookingPage({ params }: BookingPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const actor = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true, capabilities: true } });
  if (!actor || (!hasCapability(actor, "MEMBER") && actor.role !== "ADMIN")) {
    redirect("/dashboard");
  }

  const { providerId } = await params;
  if (await isEitherBlocked(session.user.id, providerId)) {
    notFound();
  }

  const provider = await prisma.user.findFirst({
    where: {
      id: providerId,
      accountStatus: "ACTIVE",
      providerPublished: true,
      OR: [{ role: "PROVIDER" }, { capabilities: { has: "PROVIDER" } }],
    },
    select: {
      ...PUBLIC_PROFILE_SELECT,
      providerMinimumNoticeHours: true,
      providerMaxBookingDays: true,
    },
  });
  if (!provider) notFound();

  const publicProvider = toPublicProfile(provider);
  const settings = await getPlatformSettings();

  const [offers, venueMappings] = await Promise.all([
    prisma.meetingOffer.findMany({
      where: { providerId: provider.id, active: true },
      orderBy: { createdAt: "asc" },
      select: { id: true, topic: true, title: true, description: true, priceCents: true, durationMinutes: true },
    }),
    prisma.providerVenue.findMany({
      where: { providerId: provider.id, active: true },
      select: { meetingLocationId: true },
    }),
  ]);
  const locations = await prisma.meetingLocation.findMany({
    where: { id: { in: venueMappings.map((venue) => venue.meetingLocationId) }, active: true, approved: true },
    orderBy: [{ city: "asc" }, { name: "asc" }],
    select: { id: true, name: true, address: true, city: true },
  });

  const startingPrice = offers.length
    ? Math.min(...offers.map((offer) => offer.priceCents))
    : null;
  const available = Boolean(offers.length && locations.length && isPaymentConfigured());

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-7 px-5 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col gap-3 text-left">
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Book a Meeting</p>
        <h1 className="text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl">
          Meeting with {publicProvider.name}
        </h1>
        <p className="text-lg leading-7 text-zinc-600 sm:text-xl">
          Choose a shared interest, a time, and an approved public meeting place. You&apos;ll review the total before secure payment.
        </p>
      </div>

      <section className="flex flex-col gap-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-3 rounded-xl border border-[#c8dfdc] bg-[#e5f1ef] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-zinc-900">A safe, physical meeting</h2>
            <p className="mt-1 text-base leading-6 text-zinc-700">
              Select from approved public venues. Confirmed booking details remain private until payment is verified.
            </p>
          </div>
          {startingPrice !== null && (
            <span className="text-2xl font-extrabold text-[#174b51]">
              From {formatCents(splitPayment(startingPrice, settings.platformFeeBps).totalAmountCents, settings.currency || BOOKING_CURRENCY)}
            </span>
          )}
        </div>

        {available ? (
          <BookingForm
            providerId={provider.id}
            providerName={publicProvider.name}
            offers={offers}
            platformFeeBps={settings.platformFeeBps}
            currency={settings.currency || BOOKING_CURRENCY}
            locations={locations}
            minimumNoticeHours={provider.providerMinimumNoticeHours}
            maxBookingDays={provider.providerMaxBookingDays}
          />
        ) : (
          <div className="flex flex-col gap-4 rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950">
            <p className="text-xl font-extrabold">This person is not accepting paid bookings yet.</p>
            <p className="text-base leading-6">
              They may still need an active offer, a public venue, or online payments may be offline.
            </p>
            <Button href="/explore" variant="outline" className="self-start">
              Back to Discover People
            </Button>
          </div>
        )}
      </section>
    </main>
  );
}
