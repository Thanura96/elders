import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatCents, BOOKING_CURRENCY } from "@/lib/money";

export default async function AdminPage() {
  const [users, openReports, activeSessions, paidVolume, pendingPayouts] = await Promise.all([
    prisma.user.count(),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.session.count({ where: { status: { in: ["ACTIVE", "CONFIRMED"] } } }),
    prisma.session.aggregate({
      where: { paymentStatus: { in: ["PAID", "RELEASED"] } },
      _sum: { totalAmountCents: true },
    }),
    prisma.providerPayout.count({ where: { status: "PENDING" } }),
  ]);
  const cards = [
    ["Members", users, "/admin/users"],
    ["Open reports", openReports, "/admin/reports"],
    ["Active sessions", activeSessions, "/admin/sessions"],
    [
      "Paid volume",
      formatCents(paidVolume._sum.totalAmountCents ?? 0, BOOKING_CURRENCY),
      "/admin/payments",
    ],
    ["Pending payouts", pendingPayouts, "/admin/payouts"],
  ];
  return (
    <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-5">
      {cards.map(([label, value, href]) => (
        <Link
          key={String(label)}
          href={String(href)}
          className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
        >
          <p className="text-sm font-bold text-zinc-600">{label}</p>
          <p className="mt-2 text-3xl font-extrabold text-[#174b51]">{value}</p>
        </Link>
      ))}
    </section>
  );
}
