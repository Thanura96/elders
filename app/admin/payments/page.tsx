import { prisma } from "@/lib/prisma";
import { getPage, PAGE_SIZE, pagination } from "@/lib/pagination";
import PaginationLinks from "@/components/admin/PaginationLinks";
import { formatCurrency, PLATFORM_COMMISSION_RATE } from "@/lib/stripe";

interface Props { searchParams: Promise<{ page?: string }> }
export default async function AdminPaymentsPage({ searchParams }: Props) {
  const page = getPage((await searchParams).page);
  const where = { paymentStatus: { not: "NOT_REQUIRED" as const } };
  const total = await prisma.session.count({ where }); const pager = pagination(total, page);
  const payments = await prisma.session.findMany({ where, orderBy: { createdAt: "desc" }, skip: (pager.page - 1) * PAGE_SIZE, take: PAGE_SIZE });
  const totalReleased = await prisma.session.aggregate({ where: { paymentStatus: "RELEASED" }, _sum: { price: true } });
  return <section className="flex flex-col gap-5"><div><h2 className="text-3xl font-black text-blue-900 dark:text-blue-400">Payments</h2><p className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">Released session volume: <span className="font-black">{formatCurrency(totalReleased._sum.price ?? 0)}</span>. Platform fee is {PLATFORM_COMMISSION_RATE * 100}%.</p></div><div className="overflow-x-auto rounded-2xl border-3 border-zinc-300 dark:border-zinc-700"><table className="w-full text-left"><thead className="bg-zinc-100 dark:bg-zinc-800"><tr><th className="p-4 text-lg">Topic</th><th className="p-4 text-lg">Amount</th><th className="p-4 text-lg">Payment</th><th className="p-4 text-lg">Session</th><th className="p-4 text-lg">Created</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.id} className="border-t-2 border-zinc-200 dark:border-zinc-800"><td className="p-4 font-bold">{payment.topic ?? "Conversation"}</td><td className="p-4 font-black">{formatCurrency(payment.price ?? 0)}</td><td className="p-4 font-bold">{payment.paymentStatus}</td><td className="p-4 font-bold">{payment.status}</td><td className="p-4 font-semibold">{payment.createdAt.toLocaleString()}</td></tr>)}</tbody></table></div><PaginationLinks basePath="/admin/payments" page={pager.page} pages={pager.pages}/></section>;
}
