import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import PersonCard from "@/components/cards/PersonCard";
import { getAverageRatings } from "@/lib/reviews";
import { hasCapability } from "@/lib/capabilities";
import Button from "@/components/ui/button";

interface PersonPageProps {
  params: Promise<{ id: string }>;
}

export default async function PersonProfilePage({ params }: PersonPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;
  const person = await prisma.user.findFirst({
    where: {
      id,
      accountStatus: "ACTIVE",
      OR: [{ role: "PROVIDER" }, { capabilities: { has: "PROVIDER" } }],
    },
    select: {
      id: true,
      name: true,
      bio: true,
      topics: true,
      languages: true,
      location: true,
      image: true,
      pricePerSession: true,
      availabilityNote: true,
      // intentionally omit email, stripe ids, exact contact info
    },
  });

  if (!person) notFound();

  const ratings = await getAverageRatings([person.id]);
  const completed = await prisma.session.count({
    where: { providerId: person.id, status: "COMPLETED" },
  });
  const canBook = hasCapability(session.user, "MEMBER") || session.user.role === "ADMIN";

  return (
    <main className="flex-1 max-w-3xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
      <h1 className="text-4xl font-black text-blue-900">Public profile</h1>
      <PersonCard
        id={person.id}
        name={person.name}
        bio={person.bio}
        topics={person.topics}
        languages={person.languages}
        location={person.location}
        image={person.image}
        pricePerSession={person.pricePerSession}
        averageRating={ratings.get(person.id) ?? null}
        availabilityNote={person.availabilityNote}
        showBookButton={canBook && person.id !== session.user.id}
      />
      <p className="text-lg font-semibold text-zinc-600">
        Completed meetings: {completed}
      </p>
      <p className="text-base font-semibold text-zinc-500">
        Private contact details and exact addresses are never shown on public profiles.
      </p>
      <div className="flex flex-wrap gap-4">
        <Button href="/explore" variant="outline" size="lg">
          Back to Discover
        </Button>
        {canBook && person.id !== session.user.id && (
          <Button href={`/bookings/${person.id}`} variant="primary" size="lg">
            Arrange a meeting
          </Button>
        )}
      </div>
    </main>
  );
}
