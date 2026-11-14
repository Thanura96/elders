import { prisma } from "@/lib/prisma";
import { formatCents, BOOKING_CURRENCY } from "@/lib/money";
import PayoutActions from "@/app/admin/payouts/PayoutActions";

export default async function AdminPayoutsPage() {
  const [pending, history] = await Promise.all([
    prisma.providerPayout.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "asc" },
    }),
    prisma.providerPayout.findMany({
      where: { status: { in: ["PAID", "FAILED"] } },
      orderBy: { updatedAt: "desc" },
      take: 50,
    }),
  ]);

  const payoutBookingIds = (
    await prisma.providerPayout.findMany({ select: { bookingId: true } })
  ).map((p) => p.bookingId);

  const completedWithoutPayout = await prisma.session.findMany({
    where: {
      status: "COMPLETED",
      ...(payoutBookingIds.length
        ? { id: { notIn: payoutBookingIds } }
        : {}),
    },
    orderBy: { completedAt: "desc" },
    take: 30,
    select: {
      id: true,
      meetingRef: true,
      providerId: true,
      providerEarningsCents: true,
      priceCents: true,
      currency: true,
      completedAt: true,
    },
  });

  const providerIds = Array.from(
    new Set([
      ...pending.map((p) => p.providerId),
      ...history.map((p) => p.providerId),
      ...completedWithoutPayout.map((p) => p.providerId),
    ])
  );
  const providers = await prisma.user.findMany({
    where: { id: { in: providerIds } },
    select: { id: true, name: true, email: true },
  });
  const providerById = new Map(providers.map((p) => [p.id, p]));

  const bookingIds = [...pending, ...history].map((p) => p.bookingId);
  const bookings = await prisma.session.findMany({
    where: { id: { in: bookingIds } },
    select: { id: true, meetingRef: true, topic: true, completedAt: true, payoutEligibleAt: true },
  });
  const bookingById = new Map(bookings.map((b) => [b.id, b]));

  return (
    <section className="flex flex-col gap-8">
      <div>
        <h2 className="text-3xl font-black text-blue-900">Provider payouts</h2>
        <p className="text-lg font-semibold text-zinc-600">
          Pay providers manually after completed meetings. Connected keeps the platform fee.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <article className="p-5 rounded-2xl border-3 border-amber-300 bg-amber-50">
          <p className="font-bold text-amber-900">Pending payouts</p>
          <p className="text-3xl font-black text-amber-950">{pending.length}</p>
        </article>
        <article className="p-5 rounded-2xl border-3 border-zinc-300 bg-white">
          <p className="font-bold text-zinc-600">Recent settled</p>
          <p className="text-3xl font-black">
            {history.filter((h) => h.status === "PAID").length}
          </p>
        </article>
        <article className="p-5 rounded-2xl border-3 border-zinc-300 bg-white">
          <p className="font-bold text-zinc-600">Completed without payout row</p>
          <p className="text-3xl font-black">{completedWithoutPayout.length}</p>
        </article>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="text-2xl font-black">Unpaid providers</h3>
        <div className="overflow-x-auto rounded-2xl border-3 border-zinc-300">
          <table className="w-full text-left">
            <thead className="bg-zinc-100">
              <tr>
                <th className="p-4">Provider</th>
                <th className="p-4">Meeting</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Created</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pending.length === 0 && (
                <tr>
                  <td className="p-4 font-semibold text-zinc-500" colSpan={5}>
                    No pending payouts.
                  </td>
                </tr>
              )}
              {pending.map((payout) => {
                const provider = providerById.get(payout.providerId);
                const booking = bookingById.get(payout.bookingId);
                return (
                  <tr key={payout.id} className="border-t-2 border-zinc-200">
                    <td className="p-4 font-bold">
                      {provider?.name ?? "Provider"}
                      <div className="text-sm font-semibold text-zinc-500">{provider?.email}</div>
                    </td>
                    <td className="p-4 font-semibold">
                      {booking?.meetingRef ?? payout.bookingId}
                      <div className="text-sm text-zinc-500">{booking?.topic}</div>
                    </td>
                    <td className="p-4 font-black">
                      {formatCents(payout.amountCents, payout.currency || BOOKING_CURRENCY)}
                    </td>
                    <td className="p-4 font-semibold">{booking?.payoutEligibleAt && booking.payoutEligibleAt > new Date() ? `Review until ${booking.payoutEligibleAt.toLocaleString()}` : payout.createdAt.toLocaleString()}</td>
                    <td className="p-4">
                      <PayoutActions payoutId={payout.id} status={payout.status} payoutEligibleAt={booking?.payoutEligibleAt} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {completedWithoutPayout.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="text-2xl font-black">Completed meetings missing payout records</h3>
          <ul className="flex flex-col gap-2">
            {completedWithoutPayout.map((meeting) => (
              <li
                key={meeting.id}
                className="p-4 rounded-xl border-2 border-amber-400 bg-amber-50 font-semibold"
              >
                {meeting.meetingRef} ·{" "}
                {providerById.get(meeting.providerId)?.name ?? meeting.providerId} ·{" "}
                {formatCents(
                  meeting.providerEarningsCents ?? meeting.priceCents ?? 0,
                  meeting.currency || BOOKING_CURRENCY
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <h3 className="text-2xl font-black">Payout history</h3>
        <div className="overflow-x-auto rounded-2xl border-3 border-zinc-300">
          <table className="w-full text-left">
            <thead className="bg-zinc-100">
              <tr>
                <th className="p-4">Provider</th>
                <th className="p-4">Meeting</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Status</th>
                <th className="p-4">Paid at</th>
                <th className="p-4">Notes</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 && (
                <tr>
                  <td className="p-4 font-semibold text-zinc-500" colSpan={6}>
                    No payout history yet.
                  </td>
                </tr>
              )}
              {history.map((payout) => {
                const provider = providerById.get(payout.providerId);
                const booking = bookingById.get(payout.bookingId);
                return (
                  <tr key={payout.id} className="border-t-2 border-zinc-200">
                    <td className="p-4 font-bold">{provider?.name ?? payout.providerId}</td>
                    <td className="p-4 font-semibold">{booking?.meetingRef ?? payout.bookingId}</td>
                    <td className="p-4 font-black">
                      {formatCents(payout.amountCents, payout.currency || BOOKING_CURRENCY)}
                    </td>
                    <td className="p-4 font-bold">{payout.status}</td>
                    <td className="p-4 font-semibold">{payout.paidAt?.toLocaleString() ?? "—"}</td>
                    <td className="p-4 font-semibold">{payout.notes ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
