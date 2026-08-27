import { prisma } from "@/lib/prisma";
import { formatCents } from "@/lib/money";

export default async function AdminAnalyticsPage() {
  const [usersByRole, sessionsByStatus, paymentByStatus, reviews, reports, released] = await Promise.all([
    prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
    prisma.session.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.session.groupBy({ by: ["paymentStatus"], _count: { _all: true } }),
    prisma.review.aggregate({ _avg: { rating: true }, _count: { _all: true } }),
    prisma.report.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.session.aggregate({
      where: { paymentStatus: { in: ["PAID", "RELEASED"] } },
      _sum: { totalAmountCents: true },
    }),
  ]);
  const groups = [
    ["Members by role", usersByRole.map((item) => [item.role, item._count._all])],
    ["Sessions by status", sessionsByStatus.map((item) => [item.status, item._count._all])],
    ["Payments by status", paymentByStatus.map((item) => [item.paymentStatus, item._count._all])],
    ["Reports by status", reports.map((item) => [item.status, item._count._all])],
  ];
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h2 className="text-3xl font-black text-blue-900 dark:text-blue-400">Analytics</h2>
        <p className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">
          Simple operational signals for the platform team.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <article className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border-3 border-zinc-300 dark:border-zinc-700">
          <p className="font-bold text-zinc-500">Average provider rating</p>
          <p className="text-4xl font-black text-blue-900 dark:text-blue-300">
            {reviews._avg.rating?.toFixed(1) ?? "—"}
          </p>
          <p className="font-semibold">{reviews._count._all} reviews</p>
        </article>
        <article className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border-3 border-zinc-300 dark:border-zinc-700">
          <p className="font-bold text-zinc-500">Paid volume</p>
          <p className="text-4xl font-black text-blue-900 dark:text-blue-300">
            {formatCents(released._sum.totalAmountCents ?? 0)}
          </p>
        </article>
        <article className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border-3 border-zinc-300 dark:border-zinc-700">
          <p className="font-bold text-zinc-500">Open reports</p>
          <p className="text-4xl font-black text-blue-900 dark:text-blue-300">
            {reports.find((item) => item.status === "OPEN")?._count._all ?? 0}
          </p>
        </article>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {groups.map(([title, items]) => (
          <article
            key={String(title)}
            className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border-3 border-zinc-300 dark:border-zinc-700"
          >
            <h3 className="text-xl font-black">{title}</h3>
            <dl className="mt-4 flex flex-col gap-2">
              {(items as [string, number][]).map(([label, count]) => (
                <div
                  key={label}
                  className="flex justify-between gap-4 border-b border-zinc-200 dark:border-zinc-700 pb-2"
                >
                  <dt className="font-semibold">{label}</dt>
                  <dd className="font-black">{count}</dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}
