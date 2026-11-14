import Image from "next/image";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import { CalendarDays, Languages, MapPin, ShieldCheck, Star } from "lucide-react";
import { getAverageRatings } from "@/lib/reviews";
import { hasCapability } from "@/lib/capabilities";
import Button from "@/components/ui/button";
import { isEitherBlocked } from "@/lib/blocking";
import { PUBLIC_PROFILE_SELECT } from "@/lib/privacy";
import { formatCents, BOOKING_CURRENCY } from "@/lib/money";

interface PersonPageProps { params: Promise<{ id: string }> }

export default async function PersonProfilePage({ params }: PersonPageProps) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { id } = await params;
  if (await isEitherBlocked(session.user.id!, id)) notFound();

  const person = await prisma.user.findFirst({
    where: { id, accountStatus: "ACTIVE", providerPublished: true, OR: [{ role: "PROVIDER" }, { capabilities: { has: "PROVIDER" } }] },
    select: PUBLIC_PROFILE_SELECT,
  });
  if (!person) notFound();

  const [ratings, completed, reviews, offers] = await Promise.all([
    getAverageRatings([person.id]),
    prisma.session.count({ where: { providerId: person.id, status: "COMPLETED" } }),
    prisma.review.findMany({ where: { revieweeId: person.id }, select: { reviewerId: true, rating: true, comment: true, createdAt: true }, orderBy: { createdAt: "desc" }, take: 4 }),
    prisma.meetingOffer.findMany({ where: { providerId: person.id, active: true }, orderBy: { createdAt: "asc" }, select: { id: true, topic: true, title: true, description: true, priceCents: true, durationMinutes: true } }),
  ]);
  const reviewerIds = reviews.map((review) => review.reviewerId);
  const reviewers = reviewerIds.length ? await prisma.user.findMany({ where: { id: { in: reviewerIds } }, select: { id: true, name: true } }) : [];
  const reviewersById = new Map(reviewers.map((reviewer) => [reviewer.id, reviewer.name]));
  const rating = ratings.get(person.id) ?? null;
  const canBook = (hasCapability(session.user, "MEMBER") || session.user.role === "ADMIN") && person.id !== session.user.id;
  const initials = person.name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase();

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-5 py-10 sm:px-6 sm:py-14">
      <div className="flex items-center gap-2 text-sm font-semibold text-zinc-600"><span>Discover People</span><span aria-hidden="true">/</span><span>{person.name}</span></div>
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-5">
            {person.image ? <Image src={person.image} alt={`${person.name}'s profile picture`} width={112} height={112} className="h-24 w-24 rounded-2xl border border-stone-200 object-cover sm:h-28 sm:w-28" /> : <div className="grid h-24 w-24 shrink-0 place-items-center rounded-2xl bg-[#e5f1ef] text-3xl font-extrabold text-[#174b51] sm:h-28 sm:w-28" aria-hidden="true">{initials}</div>}
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Meeting profile</p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl">{person.name}</h1>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-zinc-600">
                {person.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-[#c66d3d]" aria-hidden="true" />{person.location}</span>}
                {rating !== null && <span className="inline-flex items-center gap-1.5 text-zinc-800"><Star className="h-4 w-4 fill-[#c66d3d] text-[#c66d3d]" aria-hidden="true" />{rating.toFixed(1)} rating</span>}
                <span>{completed} completed {completed === 1 ? "meeting" : "meetings"}</span>
              </div>
            </div>
          </div>
          {canBook && <Button href={`/bookings/${person.id}`} size="lg" className="w-full sm:w-auto">Book a Meeting</Button>}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.45fr_.8fr]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-stone-200 bg-white p-6">
            <h2 className="text-xl font-extrabold text-zinc-900">About {person.name}</h2>
            <p className="mt-3 whitespace-pre-wrap text-base leading-7 text-zinc-700">{person.bio || "This provider has not added an introduction yet."}</p>
          </section>
          <section className="rounded-2xl border border-stone-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-extrabold text-zinc-900">Meeting offers</h2><span className="text-sm font-semibold text-zinc-600">Clear prices before booking</span></div>
            <div className="mt-5 grid gap-3">{offers.map((offer) => <article key={offer.id} className="rounded-xl border border-stone-200 bg-[#f8f7f4] p-4"><div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between"><div><p className="font-extrabold text-zinc-900">{offer.title}</p><p className="mt-1 text-sm font-semibold text-[#174b51]">{offer.topic} · {offer.durationMinutes} minutes</p>{offer.description && <p className="mt-2 text-sm leading-6 text-zinc-700">{offer.description}</p>}</div><p className="shrink-0 text-lg font-extrabold text-[#174b51]">{formatCents(offer.priceCents, BOOKING_CURRENCY)}</p></div></article>)}</div>
          </section>
          <section className="rounded-2xl border border-stone-200 bg-white p-6">
            <div className="flex items-center justify-between gap-4"><h2 className="text-xl font-extrabold text-zinc-900">Recent reviews</h2>{rating !== null && <span className="inline-flex items-center gap-1 text-sm font-bold text-zinc-700"><Star className="h-4 w-4 fill-[#c66d3d] text-[#c66d3d]" aria-hidden="true" />{rating.toFixed(1)}</span>}</div>
            {reviews.length ? <div className="mt-5 space-y-5">{reviews.map((review) => <article key={`${review.reviewerId}-${review.createdAt.toISOString()}`} className="border-t border-stone-200 pt-5 first:border-0 first:pt-0"><div className="flex items-center justify-between gap-3"><p className="font-bold text-zinc-900">{reviewersById.get(review.reviewerId) || "Connected member"}</p><p className="inline-flex items-center gap-1 text-sm font-semibold text-zinc-700"><Star className="h-4 w-4 fill-[#c66d3d] text-[#c66d3d]" aria-hidden="true" />{review.rating}/5</p></div>{review.comment && <p className="mt-2 leading-6 text-zinc-700">{review.comment}</p>}<time dateTime={review.createdAt.toISOString()} className="mt-2 block text-sm text-zinc-500">{review.createdAt.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</time></article>)}</div> : <p className="mt-3 text-base leading-6 text-zinc-600">No reviews yet. Completed meetings can be reviewed by both participants.</p>}
          </section>
        </div>
        <aside className="space-y-5">
          <section className="rounded-2xl border border-stone-200 bg-white p-5">
            <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-zinc-500">Topics & interests</h2>
            <div className="mt-4 flex flex-wrap gap-2">{person.topics.map((topic) => <span key={topic} className="rounded-full bg-[#e5f1ef] px-3 py-1.5 text-sm font-semibold text-[#174b51]">{topic}</span>)}</div>
          </section>
          <section className="rounded-2xl border border-stone-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.12em] text-zinc-500"><Languages className="h-4 w-4 text-[#1d5c63]" aria-hidden="true" />Languages</h2>
            <p className="mt-3 text-base font-medium text-zinc-800">{person.languages.length ? person.languages.join(", ") : "Not specified"}</p>
          </section>
          <section className="rounded-2xl border border-stone-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.12em] text-zinc-500"><CalendarDays className="h-4 w-4 text-[#1d5c63]" aria-hidden="true" />Availability</h2>
            <p className="mt-3 text-base leading-6 text-zinc-700">{person.availabilityNote || "Choose Book a Meeting to view available times."}</p>
          </section>
          <section className="rounded-2xl border border-[#c8dfdc] bg-[#e5f1ef] p-5">
            <h2 className="text-lg font-extrabold text-zinc-900">Pricing</h2>
            <p className="mt-2 text-2xl font-extrabold text-[#174b51]">{offers.length ? `From ${formatCents(Math.min(...offers.map((offer) => offer.priceCents)), BOOKING_CURRENCY)}` : "No offers available"}</p>
            <p className="mt-1 text-sm text-zinc-600">Choose an offer with its own duration and price. Any applicable Connected fee is shown before payment.</p>
          </section>
          <section className="rounded-2xl border border-stone-200 bg-[#f8f7f4] p-5"><ShieldCheck className="h-5 w-5 text-[#1d5c63]" aria-hidden="true" /><h2 className="mt-3 font-extrabold text-zinc-900">Private by design</h2><p className="mt-1 text-sm leading-6 text-zinc-600">Phone numbers, email addresses, and exact location details are only shared after a confirmed booking.</p></section>
        </aside>
      </div>
      <div className="flex flex-wrap gap-3"><Button href="/explore" variant="outline" size="md">Back to Discover People</Button>{canBook && <Button href={`/bookings/${person.id}`} size="md">Book a Meeting</Button>}</div>
    </main>
  );
}
