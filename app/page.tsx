import Link from "next/link";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck2,
  HeartHandshake,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  WalletCards,
} from "lucide-react";
import Button from "@/components/ui/button";
import { DEFAULT_TOPIC_NAMES } from "@/constants/topics";
import PersonCard from "@/components/cards/PersonCard";
import { prisma } from "@/lib/prisma";
import { PUBLIC_PROFILE_SELECT } from "@/lib/privacy";
import { getAverageRatings } from "@/lib/reviews";

const topics = DEFAULT_TOPIC_NAMES.slice(0, 10);

const steps = [
  { number: "01", title: "Discover", copy: "Browse people by the interests you have in common.", icon: Search },
  { number: "02", title: "Choose", copy: "Find a time and approved public place that works.", icon: CalendarCheck2 },
  { number: "03", title: "Book & Pay", copy: "Review the details and pay securely through PayHere.", icon: WalletCards },
  { number: "04", title: "Meet", copy: "Connect in person around something you both enjoy.", icon: HeartHandshake },
];

export default async function HomePage() {
  const session = await auth();
  if (session?.user) redirect("/explore");
  const providers = await prisma.user.findMany({
    where: { accountStatus: "ACTIVE", bio: { not: null }, providerPublished: true, OR: [{ role: "PROVIDER" }, { capabilities: { has: "PROVIDER" } }] },
    select: PUBLIC_PROFILE_SELECT,
    orderBy: { createdAt: "desc" },
    take: 3,
  });
  const [ratings, offers] = await Promise.all([
    getAverageRatings(providers.map((provider) => provider.id)),
    prisma.meetingOffer.findMany({ where: { providerId: { in: providers.map((provider) => provider.id) }, active: true }, select: { providerId: true, priceCents: true } }),
  ]);
  const offersByProvider = new Map<string, number[]>();
  for (const offer of offers) offersByProvider.set(offer.providerId, [...(offersByProvider.get(offer.providerId) ?? []), offer.priceCents]);

  return (
    <main className="flex-1 overflow-hidden">
      <section className="relative">
        <div className="absolute inset-x-0 top-0 -z-10 h-full bg-[radial-gradient(circle_at_90%_15%,#e2f0ed_0,transparent_27rem),radial-gradient(circle_at_10%_0%,#fff0e8_0,transparent_25rem)]" />
        <div className="mx-auto grid max-w-6xl gap-12 px-5 pb-20 pt-16 sm:px-6 sm:pt-24 lg:grid-cols-[1.1fr_.9fr] lg:items-center lg:pb-28">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#b8d9d5] bg-white/75 px-3 py-1.5 text-sm font-bold text-[#174b51]">
              <Sparkles className="h-4 w-4" aria-hidden="true" /> Shared interests. Real-world connection.
            </p>
            <h1 className="mt-6 text-5xl font-extrabold leading-[1.04] tracking-tight text-zinc-900 sm:text-6xl lg:text-7xl">
              Meet people who share what you&apos;re passionate about.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-zinc-700 sm:text-xl">
              Discover people with shared interests, book a time, and connect in the real world.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button href="/explore" size="lg" className="sm:min-w-48">Discover People <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" /></Button>
              <Button href="/offer" variant="outline" size="lg" className="sm:min-w-48">Offer Meetings</Button>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-zinc-600">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#1d5c63]" aria-hidden="true" /> Approved public venues</span>
              <span className="inline-flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-[#1d5c63]" aria-hidden="true" /> Secure booking flow</span>
            </div>
          </div>

          <aside className="rounded-2xl border border-white/80 bg-white/85 p-4 shadow-[0_18px_50px_rgba(37,55,59,.12)] backdrop-blur sm:p-6" aria-label="How a meeting comes together">
            <div className="rounded-xl bg-[#174b51] p-6 text-white">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#d8ebe8]">A meeting, made simple</span>
                <HeartHandshake className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-5 text-2xl font-bold leading-tight">Gardening at Colombo Public Library</p>
              <p className="mt-3 text-sm leading-6 text-[#d8ebe8]">Saturday · 10:00 AM · An approved public place</p>
            </div>
            <div className="grid gap-3 pt-4 sm:grid-cols-2">
              <div className="rounded-xl border border-stone-200 bg-white p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-zinc-500"><MapPin className="h-4 w-4 text-[#c66d3d]" aria-hidden="true" /> Meet safely</div>
                <p className="mt-2 font-semibold text-zinc-800">Choose from approved physical locations.</p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-white p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-zinc-500"><Star className="h-4 w-4 text-[#c66d3d]" aria-hidden="true" /> Shared interest</div>
                <p className="mt-2 font-semibold text-zinc-800">Start with a topic you both enjoy.</p>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <section className="border-y border-stone-200 bg-white" aria-labelledby="interests-heading">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Start with what matters to you</p>
              <h2 id="interests-heading" className="mt-2 text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl">Explore by interest</h2>
            </div>
            <Link href="/topics" className="text-sm font-bold text-[#174b51] underline underline-offset-4 hover:text-[#c66d3d]">See all topics</Link>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            {topics.map((topic) => (
              <Link key={topic} href={`/explore?topic=${encodeURIComponent(topic)}`} className="rounded-full border border-stone-300 bg-[#f8f7f4] px-4 py-2.5 text-base font-semibold text-zinc-800 transition-colors hover:border-[#1d5c63] hover:bg-[#e5f1ef] focus:outline-none focus:ring-2 focus:ring-[#c66d3d]">
                {topic}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {providers.length > 0 && <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6 sm:py-20" aria-labelledby="people-heading">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Meet around what matters</p><h2 id="people-heading" className="mt-2 text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl">People you may enjoy meeting</h2></div><Link href="/explore" className="text-sm font-bold text-[#174b51] underline underline-offset-4 hover:text-[#c66d3d]">Discover all people</Link></div>
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{providers.map((provider) => { const prices = offersByProvider.get(provider.id) ?? []; const startingPrice = prices.length ? Math.min(...prices) : null; return <PersonCard key={provider.id} id={provider.id} name={provider.name} bio={provider.bio} topics={provider.topics} languages={provider.languages} location={provider.location} image={provider.image} priceCents={startingPrice} offerCount={prices.length} averageRating={ratings.get(provider.id) ?? null} availabilityNote={provider.availabilityNote} />; })}</div>
      </section>}

      <section id="how-it-works" className="mx-auto max-w-6xl px-5 py-16 sm:px-6 sm:py-20" aria-labelledby="how-heading">
        <div className="max-w-xl">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">A thoughtful way to connect</p>
          <h2 id="how-heading" className="mt-2 text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl">How Connected works</h2>
        </div>
        <ol className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ number, title, copy, icon: Icon }) => (
            <li key={number} className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between text-[#174b51]"><span className="text-sm font-bold">{number}</span><Icon className="h-6 w-6" aria-hidden="true" /></div>
              <h3 className="mt-8 text-xl font-bold text-zinc-900">{title}</h3>
              <p className="mt-2 leading-6 text-zinc-600">{copy}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="safety" className="bg-[#174b51] py-16 text-white sm:py-20" aria-labelledby="safety-heading">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-6 lg:grid-cols-[.85fr_1.15fr] lg:items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#f4b18b]">Trust & safety</p>
            <h2 id="safety-heading" className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">A more comfortable way to meet.</h2>
            <p className="mt-5 max-w-md text-lg leading-8 text-[#d8ebe8]">Connected is built around clear bookings, secure payments, private contact details, and public meeting places.</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {["Verified bookings", "Secure payments", "Private contact details", "Approved meeting locations", "Reviews", "Reporting & blocking"].map((item) => (
              <li key={item} className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/10 p-4 font-semibold"><ShieldCheck className="h-5 w-5 shrink-0 text-[#f4b18b]" aria-hidden="true" />{item}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6 sm:py-20">
        <div className="rounded-2xl border border-[#c8dfdc] bg-[#e5f1ef] px-6 py-10 sm:px-10 sm:py-12">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#174b51]">Share what you love</p>
          <div className="mt-3 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div><h2 className="text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl">Turn your interests into meaningful meetings.</h2><p className="mt-3 max-w-2xl text-lg leading-7 text-zinc-700">Use the same Connected account to discover others and offer your own topic-based meetings in safe public places.</p></div>
            <Button href="/offer" size="lg" className="shrink-0">Offer Meetings <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" /></Button>
          </div>
        </div>
      </section>
    </main>
  );
}
