import { prisma } from "@/lib/prisma";
import { getPage, PAGE_SIZE, pagination } from "@/lib/pagination";
import PaginationLinks from "@/components/admin/PaginationLinks";
import UserStatusActions from "@/components/admin/UserStatusActions";
import StatusBadge from "@/components/ui/StatusBadge";

interface Props { searchParams: Promise<{ page?: string; q?: string }> }
export default async function AdminUsersPage({ searchParams }: Props) {
  const { page: rawPage, q: rawQuery } = await searchParams;
  const page = getPage(rawPage);
  const q = rawQuery?.trim().slice(0, 80) ?? "";
  const where = q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }] } : {};
  const total = await prisma.user.count({ where });
  const pager = pagination(total, page);
  const users = await prisma.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (pager.page - 1) * PAGE_SIZE, take: PAGE_SIZE, select: { id: true, name: true, email: true, role: true, accountStatus: true, createdAt: true } });
  return <section className="flex flex-col gap-5"><div><h2 className="text-3xl font-extrabold tracking-tight text-zinc-900">Users</h2><p className="mt-2 text-lg leading-7 text-zinc-600">Search members and manage account access.</p></div><form className="flex gap-3"><label className="sr-only" htmlFor="user-search">Search users</label><input id="user-search" name="q" defaultValue={q} placeholder="Search by name or email" className="min-h-12 flex-1 rounded-xl border border-stone-300 bg-white px-4 text-base font-medium focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"/><button className="min-h-12 rounded-xl bg-[#1d5c63] px-5 text-base font-bold text-white focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30">Search</button></form><div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm"><table className="w-full text-left"><thead className="bg-stone-100"><tr><th className="p-4 text-sm">Member</th><th className="p-4 text-sm">Role</th><th className="p-4 text-sm">Status</th><th className="p-4 text-sm">Actions</th></tr></thead><tbody>{users.map((user) => <tr key={user.id} className="border-t border-stone-200"><td className="p-4"><p className="font-bold text-zinc-900">{user.name}</p><p className="text-sm text-zinc-600">{user.email}</p></td><td className="p-4 font-semibold">{user.role}</td><td className="p-4"><StatusBadge status={user.accountStatus} /></td><td className="p-4">{user.role === "ADMIN" ? <span className="font-bold text-zinc-500">Protected</span> : <UserStatusActions userId={user.id} currentStatus={user.accountStatus} />}</td></tr>)}</tbody></table></div>{users.length === 0 && <p className="text-lg font-bold text-zinc-500">No members found.</p>}<PaginationLinks basePath="/admin/users" page={pager.page} pages={pager.pages} query={q ? `q=${encodeURIComponent(q)}` : ""}/></section>;
}
