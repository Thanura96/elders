import { redirect } from "next/navigation";
import { AccessError, requireAdmin } from "@/lib/access";
import AdminNavigation from "@/components/admin/AdminNavigation";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof AccessError) redirect("/dashboard");
    throw error;
  }
  return <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-7 px-5 py-10 sm:px-6 sm:py-14"><div><p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Connected admin</p><h1 className="mt-2 text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl">Platform management</h1><p className="mt-3 text-lg leading-7 text-zinc-600">Use clear, careful actions to keep the community safe.</p></div><AdminNavigation />{children}</main>;
}
