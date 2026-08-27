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
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-5 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-2 text-left">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Stay up to date</p>
          <h1 className="text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl">
            Notifications
          </h1>
          <p className="text-lg leading-7 text-zinc-600">
            Booking updates, payment activity, reminders, and safety messages appear here.
          </p>
        </div>
        <MarkAllReadButton />
      </div>

      <NotificationList notifications={notifications} />
    </main>
  );
}
