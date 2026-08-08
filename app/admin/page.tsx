import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatCurrency } from "@/lib/stripe";

export default async function AdminPage() {
  const [users, openReports, activeSessions, released] = await Promise.all([
    prisma.user.count(),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.session.count({ where: { status: { in: ["ACTIVE", "CONFIRMED"] } } }),
    prisma.session.aggregate({ where: { paymentStatus: "RELEASED" }, _sum: { price: true } }),
  ]);
  const cards = [
    ["Members", users, "/admin/users"],
    ["Open reports", openReports, "/admin/reports"],
    ["Active sessions", activeSessions, "/admin/sessions"],
    ["Released payments", formatCurrency(released._sum.price ?? 0), "/admin/payments"],
  ];
  return <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">{cards.map(([label, value, href]) => <Link key={String(label)} href={String(href)} className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border-3 border-zinc-300 dark:border-zinc-700 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-amber-500/80"><p className="text-lg font-bold text-zinc-600 dark:text-zinc-400">{label}</p><p className="text-4xl font-black text-blue-900 dark:text-blue-300 mt-2">{value}</p></Link>)}</section>;
}
