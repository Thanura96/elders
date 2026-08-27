import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import OnboardingForm from "./OnboardingForm";

export default async function OnboardingPage() {
  const session = await auth();

  if (!session || !session.user) {
    redirect("/login");
  }

  // If already onboarded, send to explore
  const user = session.user;
  const isOnboarded = Boolean(user.bio && user.topics && user.topics.length > 0);
  if (isOnboarded) {
    redirect("/explore");
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-5 py-12 sm:px-6">
      <div className="flex w-full flex-col gap-6 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-3">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Create your Connected profile</p>
          <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900">Tell us about yourself</h1>
          <p className="text-base leading-7 text-zinc-600">
            Help other members get to know you by writing a short biography and picking your favorite topics.
          </p>
        </div>

        <OnboardingForm user={session.user} />
      </div>
    </main>
  );
}
