import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import BookingForm from "@/components/booking/BookingForm";
import Button from "@/components/ui/button";
import { formatCurrency } from "@/lib/stripe";
import { hasCapability } from "@/lib/capabilities";

interface BookingPageProps {
  params: Promise<{ expertId: string }>;
}

export default async function BookingPage({ params }: BookingPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (!hasCapability(session.user, "MEMBER") && session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  const { expertId: providerId } = await params;
  const provider = await prisma.user.findFirst({
    where: {
      id: providerId,
      OR: [{ role: "PROVIDER" }, { capabilities: { has: "PROVIDER" } }],
    },
    select: {
      id: true,
      name: true,
      topics: true,
      pricePerSession: true,
      stripeAccountId: true,
      stripeOnboardingComplete: true,
    },
  });
  if (!provider) notFound();

  const available = Boolean(
    provider.pricePerSession &&
      provider.pricePerSession > 0 &&
      provider.stripeAccountId &&
      provider.stripeOnboardingComplete
  );

  return (
    <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-10 flex flex-col gap-7">
      <div className="flex flex-col gap-2 text-left">
        <p className="text-lg font-extrabold text-amber-800">STEP 1 OF 2</p>
        <h1 className="text-4xl sm:text-5xl font-black text-blue-900">
          Arrange a meeting with {provider.name}
        </h1>
        <p className="text-xl font-bold text-zinc-600">
          Choose a shared interest, date, and time for an in-person meeting.
        </p>
      </div>

      <section className="p-7 rounded-3xl bg-white border-3 border-zinc-300 flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-5 bg-amber-50 rounded-2xl border-2 border-amber-300">
          <div>
            <h2 className="text-2xl font-black text-zinc-950">In-person meeting</h2>
            <p className="text-lg font-semibold text-zinc-700">
              Secure payment is authorized before the meeting. Private meetup details appear after confirmation.
            </p>
          </div>
          {provider.pricePerSession && (
            <span className="text-3xl font-black text-amber-950">
              {formatCurrency(provider.pricePerSession)}
            </span>
          )}
        </div>

        {available ? (
          <BookingForm
            providerId={provider.id}
            expertName={provider.name}
            topics={provider.topics}
          />
        ) : (
          <div className="flex flex-col gap-4 p-5 rounded-2xl border-2 border-amber-600 bg-amber-50 text-amber-950">
            <p className="text-xl font-black">This person is not accepting paid bookings yet.</p>
            <p className="text-lg font-semibold">Please choose someone else or try again later.</p>
            <Button href="/explore" variant="outline" className="self-start">
              Back to Discover
            </Button>
          </div>
        )}
      </section>
    </main>
  );
}
