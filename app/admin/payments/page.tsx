import { prisma } from "@/lib/prisma";
import { getPage, PAGE_SIZE, pagination } from "@/lib/pagination";
import PaginationLinks from "@/components/admin/PaginationLinks";
import { formatCents, PLATFORM_COMMISSION_RATE, BOOKING_CURRENCY } from "@/lib/money";

interface Props {
  searchParams: Promise<{ page?: string }>;
}

export default async function AdminPaymentsPage({ searchParams }: Props) {
  const page = getPage((await searchParams).page);
  const where = { paymentStatus: { not: "NOT_REQUIRED" as const } };
  const total = await prisma.session.count({ where });
  const pager = pagination(total, page);
  const payments = await prisma.session.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (pager.page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  const totalPaid = await prisma.session.aggregate({
    where: { paymentStatus: { in: ["PAID", "RELEASED"] } },
    _sum: { totalAmountCents: true },
  });

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h2 className="text-3xl font-black text-blue-900 dark:text-blue-400">Payments</h2>
        <p className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">
          Paid member volume:{" "}
          <span className="font-black">
            {formatCents(totalPaid._sum.totalAmountCents ?? 0, BOOKING_CURRENCY)}
          </span>
          . Platform fee is {PLATFORM_COMMISSION_RATE * 100}% on top of provider price.
        </p>
      </div>
      <div className="overflow-x-auto rounded-2xl border-3 border-zinc-300 dark:border-zinc-700">
        <table className="w-full text-left">
          <thead className="bg-zinc-100 dark:bg-zinc-800">
            <tr>
              <th className="p-4 text-lg">Topic</th>
              <th className="p-4 text-lg">Amount</th>
              <th className="p-4 text-lg">Payment</th>
              <th className="p-4 text-lg">Session</th>
              <th className="p-4 text-lg">Created</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((payment) => (
              <tr key={payment.id} className="border-t-2 border-zinc-200 dark:border-zinc-800">
                <td className="p-4 font-bold">{payment.topic ?? "Meeting"}</td>
                <td className="p-4 font-black">
                  {formatCents(
                    payment.totalAmountCents ??
                      payment.priceCents ??
                      Math.round((payment.price ?? 0) * 100),
                    payment.currency || BOOKING_CURRENCY
                  )}
                </td>
                <td className="p-4 font-bold">{payment.paymentStatus}</td>
                <td className="p-4 font-bold">{payment.status}</td>
                <td className="p-4 font-semibold">{payment.createdAt.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PaginationLinks basePath="/admin/payments" page={pager.page} pages={pager.pages} />
    </section>
  );
}
