import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Button from "@/components/ui/button";

export default async function BookingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  return (
    <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-12">
      <div className="rounded-3xl p-8 bg-white dark:bg-zinc-900 border-3 border-zinc-300 dark:border-zinc-700 text-center flex flex-col items-center gap-5">
        <span className="text-6xl" aria-hidden="true">
          🗓️
        </span>
        <h1 className="text-4xl font-black text-blue-900 dark:text-blue-400">
          Book a Meeting
        </h1>
        <p className="text-xl font-semibold text-zinc-700 dark:text-zinc-300 max-w-xl">
          Visit Discover People to choose someone and arrange an in-person meeting.
        </p>
        <Button href="/explore" size="lg">
          Discover People
        </Button>
      </div>
    </main>
  );
}
