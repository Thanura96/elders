import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Button from "@/components/ui/button";
import ProviderBookingSettings from "@/components/booking/ProviderBookingSettings";
import BookingSessionCard from "@/components/booking/BookingSessionCard";
import { formatCurrency, PLATFORM_COMMISSION_RATE } from "@/lib/stripe";
import { isProvider, isMember, roleLabel } from "@/lib/capabilities";

type BookingStatus = "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED";
type BookingPaymentStatus =
  | "PENDING"
  | "AUTHORIZED"
  | "RELEASED"
  | "FAILED"
  | "REFUNDED"
  | "NOT_REQUIRED";

function asBookingStatus(status: string): BookingStatus {
  return status as BookingStatus;
}

function asPaymentStatus(status: string): BookingPaymentStatus {
  return status as BookingPaymentStatus;
}

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/login");

  const now = new Date();
  const bookings = await prisma.session.findMany({
    where: {
      OR: [{ memberId: user.id }, { providerId: user.id }],
      scheduledAt: { not: null },
    },
    orderBy: { scheduledAt: "asc" },
  });

  const providerView = isProvider(user);
  const memberView = isMember(user);

  const otherUserIds = Array.from(
    new Set(
      bookings.map((booking) =>
        providerView && booking.providerId === user.id
          ? booking.memberId
          : booking.providerId
      )
    )
  );
  const people = await prisma.user.findMany({
    where: { id: { in: otherUserIds } },
    select: { id: true, name: true },
  });
  const peopleById = new Map(people.map((person) => [person.id, person]));

  const bookingView = bookings.map((booking) => {
    const otherId =
      booking.providerId === user.id ? booking.memberId : booking.providerId;
    return {
      ...booking,
      otherPersonName: peopleById.get(otherId)?.name ?? "Member",
    };
  });
  const existingReviews = memberView
    ? await prisma.review.findMany({
        where: { memberId: user.id, sessionId: { in: bookings.map((booking) => booking.id) } },
        select: { sessionId: true },
      })
    : [];
  const reviewedSessionIds = new Set(existingReviews.map((review) => review.sessionId));
  const upcoming = bookingView.filter(
    (booking) =>
      booking.scheduledAt &&
      booking.scheduledAt >= now &&
      (booking.status === "PENDING" || booking.status === "CONFIRMED")
  );
  const past = bookingView.filter(
    (booking) =>
      booking.status === "COMPLETED" ||
      booking.status === "CANCELLED" ||
      (booking.scheduledAt && booking.scheduledAt < now)
  );
  const paymentHistory = bookingView.filter(
    (booking) => booking.paymentStatus !== "NOT_REQUIRED"
  );
  const releasedEarnings = bookingView
    .filter((booking) => booking.paymentStatus === "RELEASED")
    .reduce((total, booking) => total + (booking.price ?? 0) * (1 - PLATFORM_COMMISSION_RATE), 0);

  const renderBooking = (booking: (typeof bookingView)[number], interactive = false) => (
    <BookingSessionCard
      key={booking.id}
      booking={{
        id: booking.id,
        topic: booking.topic,
        price: booking.price,
        scheduledAt: booking.scheduledAt,
        status: asBookingStatus(booking.status),
        paymentStatus: asPaymentStatus(booking.paymentStatus),
      }}
      otherPersonName={booking.otherPersonName}
      viewerRole={providerView && booking.providerId === user.id ? "PROVIDER" : "MEMBER"}
      interactive={interactive}
      canReview={
        memberView &&
        booking.memberId === user.id &&
        booking.status === "COMPLETED" &&
        !reviewedSessionIds.has(booking.id)
      }
    />
  );

  return (
    <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
      <div className="flex flex-col gap-2 text-left">
        <span className="text-5xl" role="img" aria-hidden="true">🏡</span>
        <h1 className="text-4xl sm:text-5xl font-black text-blue-900 dark:text-blue-400">Hello, {user.name}!</h1>
        <p className="text-xl font-bold text-zinc-600 dark:text-zinc-400">
          {providerView
            ? "Manage meetings, payouts, and your availability."
            : "Discover people and manage your in-person meetings."}
        </p>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-zinc-900 border-3 border-zinc-300 dark:border-zinc-700 p-7 rounded-3xl shadow-sm flex flex-col gap-5 text-left">
          <div className="flex items-center gap-4 border-b-2 border-zinc-200 dark:border-zinc-800 pb-4">
            <div className="w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-950 border-3 border-amber-600 dark:border-amber-500 text-amber-950 dark:text-amber-100 flex items-center justify-center text-3xl">
              {providerView ? "🌟" : "🤝"}
            </div>
            <div>
              <h2 className="text-2xl font-black text-zinc-950 dark:text-zinc-50 leading-tight">{user.name}</h2>
              <span className="inline-block bg-amber-100 text-amber-950 border-2 border-amber-700 font-extrabold text-sm px-2.5 py-0.5 rounded-md mt-1 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-600">
                {roleLabel(user.role).toUpperCase()}
                {user.capabilities?.length ? ` · ${user.capabilities.join(" + ")}` : ""}
              </span>
            </div>
          </div>
          <p className="text-lg font-medium text-zinc-800 dark:text-zinc-200 leading-relaxed bg-zinc-50 dark:bg-zinc-950 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
            {user.bio || "No biography written yet."}
          </p>
          {(user.location || user.languages?.length > 0) && (
            <p className="text-base font-semibold text-zinc-600">
              {[user.location, user.languages?.join(", ")].filter(Boolean).join(" · ")}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {user.topics.map((topic) => (
              <span key={topic} className="bg-blue-50 text-blue-900 border-2 border-blue-700 font-extrabold text-base px-3.5 py-1 rounded-full dark:bg-blue-950/40 dark:text-blue-200 dark:border-blue-500">
                {topic}
              </span>
            ))}
          </div>
        </div>

        <aside className="bg-blue-50/50 border-3 border-blue-200 dark:bg-zinc-900/50 dark:border-zinc-800 p-7 rounded-3xl flex flex-col gap-5 text-left justify-between">
          {providerView ? (
            <>
              <div>
                <h2 className="text-xl font-extrabold text-blue-950 dark:text-blue-200">Provider earnings</h2>
                <p className="text-4xl font-black text-zinc-950 dark:text-zinc-50 mt-2">{formatCurrency(releasedEarnings)}</p>
                <p className="text-base font-semibold text-zinc-600 dark:text-zinc-400 mt-2">After the 20% platform service fee</p>
              </div>
              <Button href="/schedule" variant="outline" size="lg" className="w-full">My availability</Button>
            </>
          ) : (
            <>
              <div>
                <h2 className="text-xl font-extrabold text-blue-950 dark:text-blue-200">Ready to meet someone?</h2>
                <p className="text-lg font-semibold text-zinc-700 dark:text-zinc-300 mt-2">Discover people who share your interests and arrange a meeting.</p>
              </div>
              <Button href="/explore" size="lg" className="w-full">Discover people</Button>
            </>
          )}
          <Button href="/bookings" variant="outline" size="md" className="w-full">My meetings</Button>
        </aside>
      </section>

      {providerView && (
        <ProviderBookingSettings
          initialPrice={user.pricePerSession}
          initiallyConnected={Boolean(user.stripeAccountId)}
          initiallyComplete={user.stripeOnboardingComplete}
        />
      )}

      <section className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <div><h2 className="text-3xl font-black text-blue-900 dark:text-blue-400">Upcoming meetings</h2><p className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">Bookings that still need your attention.</p></div>
          {providerView && <Button href="/schedule" variant="outline" size="md">Full schedule</Button>}
        </div>
        {upcoming.length ? <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">{upcoming.map((booking) => renderBooking(booking, true))}</div> : (
          <div className="p-7 rounded-2xl border-2 border-dashed border-zinc-300 text-lg font-bold text-zinc-500">No upcoming meetings yet.</div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div><h2 className="text-3xl font-black text-blue-900 dark:text-blue-400">Past meetings</h2><p className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">Completed or cancelled bookings.</p></div>
        {past.length ? <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">{past.map((booking) => renderBooking(booking))}</div> : (
          <div className="p-7 rounded-2xl border-2 border-dashed border-zinc-300 text-lg font-bold text-zinc-500">Your past meetings will appear here.</div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div><h2 className="text-3xl font-black text-blue-900 dark:text-blue-400">Payment history</h2><p className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">Authorization and payout status for every paid meeting.</p></div>
        {paymentHistory.length ? <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">{paymentHistory.map((booking) => renderBooking(booking))}</div> : (
          <div className="p-7 rounded-2xl border-2 border-dashed border-zinc-300 text-lg font-bold text-zinc-500">No payment activity yet.</div>
        )}
      </section>
    </main>
  );
}
