import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import BookingSessionCard from "@/components/booking/BookingSessionCard";
import AvailabilityManager from "@/components/booking/AvailabilityManager";
import Button from "@/components/ui/button";
import { isProvider } from "@/lib/capabilities";

export default async function SchedulePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [bookings, availability, exceptions, me, activeOfferCount] = await Promise.all([
    prisma.session.findMany({
      where: { providerId: session.user.id, scheduledAt: { not: null } },
      orderBy: { scheduledAt: "asc" },
    }),
    prisma.providerAvailability.findMany({
      where: { providerId: session.user.id },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    }),
    prisma.availabilityException.findMany({
      where: { providerId: session.user.id },
      orderBy: { dateYmd: "asc" },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { timezone: true, role: true, capabilities: true },
    }),
    prisma.meetingOffer.count({ where: { providerId: session.user.id, active: true } }),
  ]);
  if (!me || !isProvider(me)) redirect("/dashboard");

  const memberIds = bookings.map((booking) => booking.memberId);
  const members = await prisma.user.findMany({
    where: { id: { in: memberIds } },
    select: { id: true, name: true },
  });
  const memberNames = new Map(members.map((member) => [member.id, member.name]));

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-7 px-5 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="flex flex-col gap-2">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Offer meetings</p>
          <h1 className="text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl">Availability & schedule</h1>
          <p className="text-lg leading-7 text-zinc-600">
            Set when you can meet in person, then manage paid bookings.
          </p>
        </div>
        <Button href="/dashboard" variant="outline" size="md">
          Back to dashboard
        </Button>
      </div>

      <AvailabilityManager
        initial={availability}
        initialExceptions={exceptions}
        defaultTimezone={me?.timezone || "UTC"}
        hasActiveOffer={activeOfferCount > 0}
      />

      <h2 className="text-2xl font-extrabold tracking-tight text-zinc-900">Upcoming & past meetings</h2>
      {bookings.length ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {bookings.map((booking) => (
            <BookingSessionCard
              key={booking.id}
              booking={{
                id: booking.id,
                meetingRef: booking.meetingRef,
                topic: booking.topic,
                price: booking.price,
                priceCents: booking.priceCents,
                totalAmountCents: booking.totalAmountCents,
                providerEarningsCents: booking.providerEarningsCents,
                currency: booking.currency,
                scheduledAt: booking.scheduledAt,
                endsAt: booking.endsAt,
                durationMinutes: booking.durationMinutes,
                status: booking.status,
                paymentStatus: booking.paymentStatus,
              }}
              otherPersonName={memberNames.get(booking.memberId) ?? "Member"}
              viewerRole="PROVIDER"
              interactive
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <span className="text-5xl" aria-hidden="true">
            📅
          </span>
          <p className="text-base font-semibold text-zinc-600">No paid meetings are scheduled yet.</p>
        </div>
      )}
    </main>
  );
}
