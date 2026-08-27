import { requireAdmin } from "@/lib/access";
import { getPlatformSettings } from "@/lib/platform";
import AdminSettingsForm from "./AdminSettingsForm";

export default async function AdminSettingsPage() {
  await requireAdmin();
  const settings = await getPlatformSettings();

  return (
    <main className="flex flex-col gap-6 max-w-xl">
      <div>
        <h1 className="text-4xl font-black text-blue-900">Platform settings</h1>
        <p className="text-lg font-semibold text-zinc-600">
          Configure commission and cancellation refund policy. Values are enforced server-side.
        </p>
      </div>
      <AdminSettingsForm initial={settings} />
    </main>
  );
}
