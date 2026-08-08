import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getNotificationsAction } from "@/app/actions/notification";
import NotificationList from "@/components/notifications/NotificationList";
import MarkAllReadButton from "./MarkAllReadButton";

export default async function NotificationsPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const result = await getNotificationsAction();
  const notifications = result.success ? result.notifications! : [];

  return (
    <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-2 text-left">
          <h1 className="text-4xl sm:text-5xl font-black text-blue-900 dark:text-blue-400">
            Your Alerts
          </h1>
          <p className="text-xl font-bold text-zinc-600 dark:text-zinc-400">
            Session invites, messages, and updates appear here.
          </p>
        </div>
        <MarkAllReadButton />
      </div>

      <NotificationList notifications={notifications} />
    </main>
  );
}
