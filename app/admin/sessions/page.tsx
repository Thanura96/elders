import { prisma } from "@/lib/prisma";
import { getPage, PAGE_SIZE, pagination } from "@/lib/pagination";
import PaginationLinks from "@/components/admin/PaginationLinks";

interface Props { searchParams: Promise<{ page?: string }> }
export default async function AdminSessionsPage({ searchParams }: Props) {
  const page = getPage((await searchParams).page);
  const total = await prisma.session.count(); const pager = pagination(total, page);
  const sessions = await prisma.session.findMany({ orderBy: { createdAt: "desc" }, skip: (pager.page - 1) * PAGE_SIZE, take: PAGE_SIZE });
  const ids = Array.from(new Set(sessions.flatMap((session) => [session.memberId, session.providerId])));
  const people = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }); const names = new Map(people.map((person) => [person.id, person.name]));
  return <section className="flex flex-col gap-5"><div><h2 className="text-3xl font-black text-blue-900 dark:text-blue-400">Sessions</h2><p className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">Review communication and paid session activity.</p></div><div className="overflow-x-auto rounded-2xl border-3 border-zinc-300 dark:border-zinc-700"><table className="w-full text-left"><thead className="bg-zinc-100 dark:bg-zinc-800"><tr><th className="p-4 text-lg">Participants</th><th className="p-4 text-lg">Topic / type</th><th className="p-4 text-lg">Status</th><th className="p-4 text-lg">When</th></tr></thead><tbody>{sessions.map((session) => <tr key={session.id} className="border-t-2 border-zinc-200 dark:border-zinc-800"><td className="p-4 font-bold">{names.get(session.memberId) ?? "Elder"} <span className="text-zinc-500">with</span> {names.get(session.providerId) ?? "Expert"}</td><td className="p-4 font-semibold">{session.topic ?? session.type}</td><td className="p-4 font-bold">{session.status}</td><td className="p-4 font-semibold">{(session.scheduledAt ?? session.createdAt).toLocaleString()}</td></tr>)}</tbody></table></div><PaginationLinks basePath="/admin/sessions" page={pager.page} pages={pager.pages}/></section>;
}
