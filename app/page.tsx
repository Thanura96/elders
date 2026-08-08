import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Button from "@/components/ui/button";
import { PRODUCT_NAME, PRODUCT_TAGLINE } from "@/constants/topics";

export default async function HomePage() {
  const session = await auth();

  if (session?.user) {
    redirect("/explore");
  }

  return (
    <main className="flex-1 flex flex-col items-center justify-center px-6 py-12 max-w-4xl mx-auto text-center gap-10">
      <div className="flex flex-col gap-4">
        <h1 className="text-5xl sm:text-7xl font-extrabold text-blue-900 leading-tight tracking-tight">
          {PRODUCT_NAME}
        </h1>
        <p className="text-xl sm:text-2xl font-bold text-zinc-700 max-w-2xl mx-auto leading-relaxed">
          {PRODUCT_TAGLINE}
        </p>
      </div>

      <div className="w-full bg-white border-3 border-zinc-300 p-8 rounded-3xl shadow-sm flex flex-col gap-6 max-w-md mx-auto">
        <h2 className="text-2xl font-black text-zinc-950">Get started</h2>
        <div className="flex flex-col gap-4">
          <Button variant="primary" size="lg" className="w-full" href="/signup">
            Join Connected
          </Button>
          <Button variant="outline" size="lg" className="w-full" href="/login">
            Sign in
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full text-left mt-4">
        <div className="p-6 bg-blue-50/50 border-2 border-blue-200 rounded-2xl">
          <h3 className="text-xl font-bold text-blue-900">Shared interests</h3>
          <p className="text-lg font-semibold text-zinc-700 mt-2">
            History, gardening, chess, books, photography, and more.
          </p>
        </div>
        <div className="p-6 bg-amber-50/50 border-2 border-amber-200 rounded-2xl">
          <h3 className="text-xl font-bold text-amber-900">Real-world meetings</h3>
          <p className="text-lg font-semibold text-zinc-700 mt-2">
            Arrange and pay for in-person meetups around topics you care about.
          </p>
        </div>
        <div className="p-6 bg-green-50/50 border-2 border-green-200 rounded-2xl">
          <h3 className="text-xl font-bold text-green-900">Built for everyone</h3>
          <p className="text-lg font-semibold text-zinc-700 mt-2">
            Large, clear design that stays welcoming for all ages.
          </p>
        </div>
      </div>

      <p className="text-base font-semibold text-zinc-500">
        Looking for something specific?{" "}
        <Link href="/signup" className="text-blue-800 underline font-bold">
          Create a free account
        </Link>
      </p>
    </main>
  );
}
