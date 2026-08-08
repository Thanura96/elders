import { prisma } from "@/lib/prisma";
import { getPage, PAGE_SIZE, pagination } from "@/lib/pagination";
import PaginationLinks from "@/components/admin/PaginationLinks";
import ReportResolutionActions from "@/components/admin/ReportResolutionActions";

interface Props { searchParams: Promise<{ page?: string }> }
export default async function AdminReportsPage({ searchParams }: Props) {
  const page = getPage((await searchParams).page); const total = await prisma.report.count(); const pager = pagination(total, page);
  const reports = await prisma.report.findMany({ orderBy: { createdAt: "desc" }, skip: (pager.page - 1) * PAGE_SIZE, take: PAGE_SIZE });
  const ids = Array.from(new Set(reports.flatMap((report) => [report.reporterId, report.reportedUserId]))); const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } }); const userMap = new Map(users.map((user) => [user.id, user]));
  return <section className="flex flex-col gap-5"><div><h2 className="text-3xl font-black text-blue-900 dark:text-blue-400">Safety reports</h2><p className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">Handle reports carefully and only share information when necessary.</p></div><div className="flex flex-col gap-4">{reports.map((report) => <article key={report.id} className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border-3 border-zinc-300 dark:border-zinc-700 flex flex-col gap-3"><div className="flex flex-col sm:flex-row sm:justify-between gap-2"><h3 className="text-xl font-black">Report about {userMap.get(report.reportedUserId)?.name ?? "unknown member"}</h3><span className="self-start rounded-full border-2 border-amber-700 bg-amber-100 px-3 py-1 font-extrabold text-amber-950">{report.status}</span></div><p className="text-lg font-semibold text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap">{report.reason}</p><p className="text-base font-bold text-zinc-500">Submitted by {userMap.get(report.reporterId)?.email ?? "unknown"} · {report.createdAt.toLocaleString()}</p>{report.status === "OPEN" && <ReportResolutionActions reportId={report.id}/>}</article>)}</div>{reports.length === 0 && <p className="text-lg font-bold text-zinc-500">No reports have been submitted.</p>}<PaginationLinks basePath="/admin/reports" page={pager.page} pages={pager.pages}/></section>;
}
