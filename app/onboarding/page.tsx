import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import OnboardingForm from "./OnboardingForm";

export default async function OnboardingPage() {
  const session = await auth();

  if (!session || !session.user) {
    redirect("/login");
  }

  // If already onboarded, send to explore
  const user = session.user as any;
  const isOnboarded = user.bio && user.topics && user.topics.length > 0;
  if (isOnboarded) {
    redirect("/explore");
  }

  return (
    <main className="flex-1 flex flex-col items-center justify-center px-6 py-12 max-w-2xl mx-auto w-full">
      <div className="w-full bg-white dark:bg-zinc-900 border-3 border-zinc-300 dark:border-zinc-700 p-8 rounded-3xl shadow-sm flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-extrabold text-blue-900 dark:text-blue-400">Tell Us About Yourself</h1>
          <p className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">
            Help other members get to know you by writing a short biography and picking your favorite topics.
          </p>
        </div>

        <OnboardingForm user={session.user} />
      </div>
    </main>
  );
}
