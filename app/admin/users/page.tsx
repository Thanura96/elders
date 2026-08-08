import { prisma } from "@/lib/prisma";
import { getPage, PAGE_SIZE, pagination } from "@/lib/pagination";
import PaginationLinks from "@/components/admin/PaginationLinks";
import UserStatusActions from "@/components/admin/UserStatusActions";

interface Props { searchParams: Promise<{ page?: string; q?: string }> }
export default async function AdminUsersPage({ searchParams }: Props) {
  const { page: rawPage, q: rawQuery } = await searchParams;
  const page = getPage(rawPage);
  const q = rawQuery?.trim().slice(0, 80) ?? "";
  const where = q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }] } : {};
  const total = await prisma.user.count({ where });
  const pager = pagination(total, page);
  const users = await prisma.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (pager.page - 1) * PAGE_SIZE, take: PAGE_SIZE, select: { id: true, name: true, email: true, role: true, accountStatus: true, createdAt: true } });
  return <section className="flex flex-col gap-5"><div><h2 className="text-3xl font-black text-blue-900 dark:text-blue-400">Users</h2><p className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">Search members and manage account access.</p></div><form className="flex gap-3"><label className="sr-only" htmlFor="user-search">Search users</label><input id="user-search" name="q" defaultValue={q} placeholder="Search by name or email" className="flex-1 rounded-xl border-3 border-zinc-400 px-4 py-3 text-lg font-semibold dark:bg-zinc-900"/><button className="rounded-xl bg-blue-700 px-5 py-3 text-lg font-extrabold text-white focus:outline-none focus:ring-4 focus:ring-amber-500/80">Search</button></form><div className="overflow-x-auto rounded-2xl border-3 border-zinc-300 dark:border-zinc-700"><table className="w-full text-left"><thead className="bg-zinc-100 dark:bg-zinc-800"><tr><th className="p-4 text-lg">Member</th><th className="p-4 text-lg">Role</th><th className="p-4 text-lg">Status</th><th className="p-4 text-lg">Actions</th></tr></thead><tbody>{users.map((user) => <tr key={user.id} className="border-t-2 border-zinc-200 dark:border-zinc-800"><td className="p-4"><p className="font-black text-lg">{user.name}</p><p className="font-semibold text-zinc-600 dark:text-zinc-400">{user.email}</p></td><td className="p-4 font-bold">{user.role}</td><td className="p-4 font-bold">{user.accountStatus}</td><td className="p-4">{user.role === "ADMIN" ? <span className="font-bold text-zinc-500">Protected</span> : <UserStatusActions userId={user.id} currentStatus={user.accountStatus} />}</td></tr>)}</tbody></table></div>{users.length === 0 && <p className="text-lg font-bold text-zinc-500">No members found.</p>}<PaginationLinks basePath="/admin/users" page={pager.page} pages={pager.pages} query={q ? `q=${encodeURIComponent(q)}` : ""}/></section>;
}
