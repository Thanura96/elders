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
  return <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 flex flex-col gap-7"><div><p className="text-lg font-extrabold text-amber-800 dark:text-amber-300">CONNECTED ADMIN</p><h1 className="text-4xl sm:text-5xl font-black text-blue-900 dark:text-blue-400">Platform management</h1><p className="text-xl font-bold text-zinc-600 dark:text-zinc-400 mt-2">Use clear, careful actions to keep the community safe.</p></div><AdminNavigation />{children}</main>;
}
