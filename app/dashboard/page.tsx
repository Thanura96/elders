import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Button from "@/components/ui/button";
import BookingSessionCard from "@/components/booking/BookingSessionCard";
import ContactSettingsForm from "@/components/forms/ContactSettingsForm";
import EmptyState from "@/components/cards/EmptyState";
import { formatCents, BOOKING_CURRENCY } from "@/lib/money";
import { isProvider, isMember } from "@/lib/capabilities";
import EnableDiscoverButton from "@/components/account/EnableDiscoverButton";

const OPEN_STATUSES = new Set(["PENDING", "PENDING_PAYMENT", "PAID", "CONFIRMED"]);

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/login");
  const bookings = await prisma.session.findMany({ where: { OR: [{ memberId: user.id }, { providerId: user.id }], scheduledAt: { not: null } }, orderBy: { scheduledAt: "asc" } });
  const providerView = isProvider(user); const memberView = isMember(user); const now = new Date();
  const otherUserIds = Array.from(new Set(bookings.map((booking) => booking.providerId === user.id ? booking.memberId : booking.providerId)));
  const [people, myReviews] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: otherUserIds } }, select: { id: true, name: true } }),
    prisma.review.findMany({ where: { reviewerId: user.id, sessionId: { in: bookings.map((booking) => booking.id) } }, select: { sessionId: true } }),
  ]);
  const peopleById = new Map(people.map((person) => [person.id, person]));
  const reviewedSessionIds = new Set(myReviews.map((review) => review.sessionId));
  const bookingView = bookings.map((booking) => ({ ...booking, otherPersonName: peopleById.get(booking.providerId === user.id ? booking.memberId : booking.providerId)?.name ?? "Member" }));
  const upcoming = bookingView.filter((booking) => booking.scheduledAt && booking.scheduledAt >= now && OPEN_STATUSES.has(booking.status));
  const past = bookingView.filter((booking) => booking.status === "COMPLETED" || booking.status === "CANCELLED" || booking.status === "REFUNDED" || (booking.scheduledAt && booking.scheduledAt < now));
  const paymentHistory = bookingView.filter((booking) => booking.paymentStatus !== "NOT_REQUIRED");
  const completedMeetings = bookingView.filter((booking) => booking.status === "COMPLETED").length;
  const completedEarnings = bookingView.filter((booking) => booking.status === "COMPLETED" && booking.providerId === user.id).reduce((total, booking) => total + (booking.providerEarningsCents ?? booking.priceCents ?? Math.round((booking.price ?? 0) * 100)), 0);
  const renderBooking = (booking: (typeof bookingView)[number], interactive = false) => <BookingSessionCard key={booking.id} booking={{ id: booking.id, meetingRef: booking.meetingRef, topic: booking.topic, price: booking.price, priceCents: booking.priceCents, totalAmountCents: booking.totalAmountCents, providerEarningsCents: booking.providerEarningsCents, currency: booking.currency, scheduledAt: booking.scheduledAt, endsAt: booking.endsAt, durationMinutes: booking.durationMinutes, status: booking.status, paymentStatus: booking.paymentStatus }} otherPersonName={booking.otherPersonName} viewerRole={providerView && booking.providerId === user.id ? "PROVIDER" : "MEMBER"} interactive={interactive} canReview={booking.status === "COMPLETED" && (booking.memberId === user.id || booking.providerId === user.id) && !reviewedSessionIds.has(booking.id)} />;

  return <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-5 py-10 sm:px-6 sm:py-14">
    <div className="flex flex-col gap-3"><p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Your Connected space</p><h1 className="text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl">Hello, {user.name.split(" ")[0]}</h1><p className="max-w-2xl text-lg leading-7 text-zinc-600">{providerView ? "Discover people, manage your own meeting offers, and keep every booking in one place." : "Keep track of your meetings, discover people, or start offering an interest when you are ready."}</p></div>
    <div className="flex flex-wrap gap-3" aria-label="Dashboard shortcuts">{memberView ? <Button href="/explore" size="lg">Discover People</Button> : <EnableDiscoverButton />}<Button href="/offer" variant="outline" size="lg">{providerView ? "Manage My Offers" : "Offer Meetings"}</Button>{providerView && <Button href="/schedule" variant="outline" size="lg">Manage Availability</Button>}{providerView && <Button href="/earnings" variant="outline" size="lg">View Earnings</Button>}<Button href="/notifications" variant="outline" size="lg">Notifications</Button></div>
    <section className={`grid gap-4 ${providerView ? "sm:grid-cols-4" : "sm:grid-cols-3"}`} aria-label="Meeting summary"><article className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"><p className="text-sm font-bold text-zinc-500">Upcoming meetings</p><p className="mt-2 text-3xl font-extrabold text-[#174b51]">{upcoming.length}</p></article><article className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"><p className="text-sm font-bold text-zinc-500">Completed meetings</p><p className="mt-2 text-3xl font-extrabold text-[#174b51]">{completedMeetings}</p></article><article className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"><p className="text-sm font-bold text-zinc-500">How you use Connected</p><p className="mt-2 text-lg font-extrabold text-zinc-900">{memberView && providerView ? "Discover + offer" : providerView ? "Offer meetings" : "Discover people"}</p></article>{providerView && <article className="rounded-2xl border border-[#c8dfdc] bg-[#e5f1ef] p-5"><p className="text-sm font-bold text-zinc-600">Completed earnings</p><p className="mt-2 text-2xl font-extrabold text-[#174b51]">{formatCents(completedEarnings, BOOKING_CURRENCY)}</p><p className="mt-1 text-xs leading-5 text-zinc-600">Manual payout status is shown in Earnings.</p></article>}</section>
    {providerView && <section className="rounded-2xl border border-[#c8dfdc] bg-[#e5f1ef] p-5 shadow-sm"><h2 className="text-xl font-extrabold text-zinc-900">Your meeting offers</h2><p className="mt-1 max-w-2xl text-base leading-6 text-zinc-700">Set a topic-specific price, duration, venue, and availability in one place. Your public profile only appears when it is ready for a real booking.</p><Button href="/offer" size="md" className="mt-4">Manage My Offers</Button></section>}
    <section className="flex flex-col gap-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-extrabold tracking-tight text-zinc-900">Upcoming Meetings</h2>{memberView && <Button href="/explore" variant="outline" size="md">Discover People</Button>}</div>{upcoming.length ? <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">{upcoming.map((booking) => renderBooking(booking, true))}</div> : <EmptyState title="No upcoming meetings" description="You don't have any upcoming meetings yet." icon="📅" action={memberView ? <Button href="/explore" size="md">Discover People</Button> : undefined} />}</section>
    <section className="flex flex-col gap-4"><h2 className="text-2xl font-extrabold tracking-tight text-zinc-900">Past Meetings</h2>{past.length ? <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">{past.map((booking) => renderBooking(booking, ["CONFIRMED", "PAID"].includes(booking.status)))}</div> : <p className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-base text-zinc-600">No past meetings yet.</p>}</section>
    <section className="flex flex-col gap-4"><h2 className="text-2xl font-extrabold tracking-tight text-zinc-900">Recent Activity</h2>{paymentHistory.length ? <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">{paymentHistory.slice(0, 8).map((booking) => renderBooking(booking))}</div> : <p className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-base text-zinc-600">No payment activity yet.</p>}</section>
    <ContactSettingsForm initialPhone={user.contactPhone} initialWhatsApp={user.contactWhatsApp} />
  </main>;
}
