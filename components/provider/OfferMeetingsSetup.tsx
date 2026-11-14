"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Circle, Eye, MapPin, Plus, Rocket, X } from "lucide-react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { DEFAULT_TOPIC_NAMES, COMMON_LANGUAGES } from "@/constants/topics";
import {
  deleteMeetingOfferAction,
  publishProviderProfileAction,
  saveMeetingOfferAction,
  saveProviderProfileAction,
  setMeetingOfferActiveAction,
  startOfferingMeetingsAction,
  updateProviderVenuesAction,
} from "@/app/actions/provider";
import { formatCents } from "@/lib/money";

type Offer = {
  id: string;
  topic: string;
  title: string;
  description: string | null;
  priceCents: number;
  durationMinutes: number;
  active: boolean;
};

type Readiness = {
  hasIntroduction: boolean;
  hasTopics: boolean;
  hasPrivateContact: boolean;
  hasServiceArea: boolean;
  hasActiveOffer: boolean;
  hasAvailability: boolean;
  hasVenue: boolean;
  ready: boolean;
};

type Profile = {
  bio: string | null;
  topics: string[];
  languages: string[];
  location: string | null;
  availabilityNote: string | null;
  providerServiceArea: string | null;
  providerMinimumNoticeHours: number;
  providerMaxBookingDays: number;
  providerBufferMinutes: number;
  providerPublished: boolean;
  contactPhone: string | null;
};

const DURATIONS = [30, 45, 60, 90, 120];

function Check({ done, label, hint }: { done: boolean; label: string; hint: string }) {
  return (
    <li className="flex gap-3 rounded-xl border border-stone-200 bg-white p-3">
      {done ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#1d5c63]" aria-hidden="true" /> : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-zinc-400" aria-hidden="true" />}
      <div><p className="font-bold text-zinc-900">{label}</p><p className="mt-0.5 text-sm leading-5 text-zinc-600">{hint}</p></div>
    </li>
  );
}

export default function OfferMeetingsSetup({
  profile,
  offers,
  locations,
  selectedVenueIds,
  readiness: initialReadiness,
  canOffer,
  publicProfileId,
}: {
  profile: Profile;
  offers: Offer[];
  locations: { id: string; name: string; city: string }[];
  selectedVenueIds: string[];
  readiness: Readiness | null;
  canOffer: boolean;
  publicProfileId: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [topics, setTopics] = useState(profile.topics);
  const [languages, setLanguages] = useState(profile.languages);
  const [venues, setVenues] = useState(selectedVenueIds);
  const [currentOffers, setCurrentOffers] = useState(offers);
  const [readiness, setReadiness] = useState(initialReadiness);
  const [offerOpen, setOfferOpen] = useState(false);
  const [offerTopic, setOfferTopic] = useState(profile.topics[0] ?? DEFAULT_TOPIC_NAMES[0] ?? "");
  const [offerTitle, setOfferTitle] = useState("");
  const [offerDescription, setOfferDescription] = useState("");
  const [offerPrice, setOfferPrice] = useState("");
  const [offerDuration, setOfferDuration] = useState(60);

  const progress = useMemo(() => {
    if (!readiness) return 0;
    return Object.entries(readiness).filter(([key, value]) => key !== "ready" && value).length;
  }, [readiness]);

  const updateReadiness = (next: Readiness | undefined) => {
    if (next) setReadiness(next);
    router.refresh();
  };

  const startOffering = () => startTransition(async () => {
    const result = await startOfferingMeetingsAction();
    if (result.error) return toast(result.error, "error");
    toast("Your account can now offer meetings. Set up your public listing next.");
    router.refresh();
  });

  const saveProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await saveProviderProfileAction({
        bio: String(data.get("bio") ?? ""),
        topics,
        languages,
        location: String(data.get("location") ?? ""),
        availabilityNote: String(data.get("availabilityNote") ?? ""),
        providerServiceArea: String(data.get("providerServiceArea") ?? ""),
        providerMinimumNoticeHours: Number(data.get("providerMinimumNoticeHours") ?? 24),
        providerMaxBookingDays: Number(data.get("providerMaxBookingDays") ?? 60),
        providerBufferMinutes: Number(data.get("providerBufferMinutes") ?? 15),
      });
      if (result.error) return toast(result.error, "error");
      updateReadiness(result.readiness);
      toast("Your public profile details are saved.");
    });
  };

  const saveVenues = () => startTransition(async () => {
    const result = await updateProviderVenuesAction(venues);
    if (result.error) return toast(result.error, "error");
    updateReadiness(result.readiness);
    toast("Your meeting venues are saved.");
  });

  const saveOffer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    startTransition(async () => {
      const result = await saveMeetingOfferAction({
        topic: offerTopic,
        title: offerTitle,
        description: offerDescription,
        pricePerSession: Number(offerPrice),
        durationMinutes: offerDuration,
      });
      if (result.error) return toast(result.error, "error");
      setOfferOpen(false);
      setOfferTitle(""); setOfferDescription(""); setOfferPrice("");
      updateReadiness(result.readiness);
      toast("Your meeting offer is ready.");
    });
  };

  const publish = () => startTransition(async () => {
    const result = await publishProviderProfileAction();
    if (result.error) {
      if (result.readiness) setReadiness(result.readiness);
      return toast(result.error, "error");
    }
    updateReadiness(result.readiness);
    toast("Your profile is now visible in Discover People.");
  });

  if (!canOffer) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-7 px-5 py-10 sm:px-6 sm:py-14">
        <div><p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Your Connected account</p><h1 className="mt-2 text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl">Share what you know. Earn from meaningful meetings.</h1><p className="mt-3 max-w-2xl text-lg leading-7 text-zinc-600">You keep the same account. Add an offering whenever you are ready, while still using Connected to discover and book other people.</p></div>
        <section className="rounded-2xl border border-[#c8dfdc] bg-[#e5f1ef] p-6 shadow-sm"><h2 className="text-2xl font-extrabold text-zinc-900">Start offering meetings</h2><ol className="mt-4 space-y-3 text-base leading-6 text-zinc-700"><li><span className="font-extrabold">1. </span>Describe the topics you enjoy sharing.</li><li><span className="font-extrabold">2. </span>Set your offers, public venues, and availability.</li><li><span className="font-extrabold">3. </span>Publish only when you are ready for paid bookings.</li></ol><Button type="button" size="lg" className="mt-6" disabled={pending} onClick={startOffering}><Rocket className="mr-2 h-5 w-5" aria-hidden="true" />{pending ? "Starting…" : "Start offering meetings"}</Button></section>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-5 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Offer meetings</p><h1 className="mt-2 text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl">Build your public meeting profile</h1><p className="mt-3 max-w-3xl text-lg leading-7 text-zinc-600">You are never locked into a role. Keep discovering people and add offerings whenever you want to share an interest or experience.</p></div>{profile.providerPublished ? <span className="inline-flex items-center gap-2 self-start rounded-full bg-[#e5f1ef] px-4 py-2 text-sm font-extrabold text-[#174b51]"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />Live in discovery</span> : <span className="self-start rounded-full bg-[#fff0e8] px-4 py-2 text-sm font-extrabold text-[#924620]">Draft — not visible yet</span>}</div>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-xl font-extrabold text-zinc-900">Publishing checklist</h2><p className="mt-1 text-sm leading-6 text-zinc-600">{progress}/7 essentials complete. We only show complete, bookable profiles to other people.</p></div><Button type="button" size="md" disabled={pending || !readiness?.ready} onClick={publish}>{profile.providerPublished ? "Refresh listing" : "Publish profile"}</Button></div><ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Check done={Boolean(readiness?.hasIntroduction && readiness?.hasTopics)} label="Public introduction" hint="Bio and topics" /><Check done={Boolean(readiness?.hasPrivateContact)} label="Private contact" hint={profile.contactPhone ? "Ready for confirmed meetings" : "Add it in your account settings"} /><Check done={Boolean(readiness?.hasServiceArea)} label="Meeting area" hint="General city or region" /><Check done={Boolean(readiness?.hasActiveOffer)} label="Live offer" hint="Price and duration" /><Check done={Boolean(readiness?.hasVenue)} label="Public venue" hint="A place you accept" /><Check done={Boolean(readiness?.hasAvailability)} label="Availability" hint="At least one weekly time" /></ul></section>

      <form onSubmit={saveProfile} className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"><div><p className="text-sm font-bold uppercase tracking-[0.12em] text-[#c66d3d]">1. Your public profile</p><h2 className="mt-1 text-2xl font-extrabold text-zinc-900">Help people decide whether you are a good match</h2><p className="mt-2 text-sm leading-6 text-zinc-600">Use your general area only. Never include a home address, phone number, or banking details here.</p></div><div className="mt-6 grid gap-5"><label className="grid gap-1.5 text-sm font-bold text-zinc-800">Introduction<textarea name="bio" defaultValue={profile.bio ?? ""} required minLength={30} maxLength={2000} rows={5} className="rounded-xl border border-stone-300 px-3 py-3 text-base font-medium focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30" placeholder="What do you enjoy sharing, and what kind of conversation can people expect?" /></label><div><p className="text-sm font-bold text-zinc-800">Topics you can offer</p><div className="mt-2 flex flex-wrap gap-2">{DEFAULT_TOPIC_NAMES.map((topic) => { const selected = topics.includes(topic); return <button key={topic} type="button" aria-pressed={selected} onClick={() => setTopics((current) => selected ? current.filter((item) => item !== topic) : [...current, topic])} className={`rounded-full border px-3 py-2 text-sm font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-[#c66d3d] ${selected ? "border-[#1d5c63] bg-[#e5f1ef] text-[#174b51]" : "border-stone-300 bg-white text-zinc-700 hover:border-[#1d5c63]"}`}>{topic}</button>; })}</div></div><div><p className="text-sm font-bold text-zinc-800">Languages you can use</p><div className="mt-2 flex flex-wrap gap-2">{COMMON_LANGUAGES.map((language) => { const selected = languages.includes(language); return <button key={language} type="button" aria-pressed={selected} onClick={() => setLanguages((current) => selected ? current.filter((item) => item !== language) : [...current, language])} className={`rounded-full border px-3 py-2 text-sm font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-[#c66d3d] ${selected ? "border-[#1d5c63] bg-[#e5f1ef] text-[#174b51]" : "border-stone-300 bg-white text-zinc-700 hover:border-[#1d5c63]"}`}>{language}</button>; })}</div></div><div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1.5 text-sm font-bold text-zinc-800">Your general location<input name="location" defaultValue={profile.location ?? ""} required maxLength={100} placeholder="e.g. Colombo" className="min-h-11 rounded-xl border border-stone-300 px-3 text-base font-medium focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30" /></label><label className="grid gap-1.5 text-sm font-bold text-zinc-800">Where you can meet<input name="providerServiceArea" defaultValue={profile.providerServiceArea ?? profile.location ?? ""} required maxLength={100} placeholder="e.g. Colombo 01–07" className="min-h-11 rounded-xl border border-stone-300 px-3 text-base font-medium focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30" /></label></div><label className="grid gap-1.5 text-sm font-bold text-zinc-800">Availability note <span className="font-medium text-zinc-500">(optional)</span><textarea name="availabilityNote" defaultValue={profile.availabilityNote ?? ""} maxLength={500} rows={2} className="rounded-xl border border-stone-300 px-3 py-3 text-base font-medium focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30" placeholder="For example: weekday afternoons are easiest for me." /></label><div className="grid gap-4 sm:grid-cols-3"><label className="grid gap-1.5 text-sm font-bold text-zinc-800">Minimum notice<select name="providerMinimumNoticeHours" defaultValue={profile.providerMinimumNoticeHours} className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-base font-semibold"><option value="1">1 hour</option><option value="4">4 hours</option><option value="12">12 hours</option><option value="24">24 hours</option><option value="48">48 hours</option></select></label><label className="grid gap-1.5 text-sm font-bold text-zinc-800">Booking window<select name="providerMaxBookingDays" defaultValue={profile.providerMaxBookingDays} className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-base font-semibold"><option value="14">14 days</option><option value="30">30 days</option><option value="60">60 days</option><option value="90">90 days</option></select></label><label className="grid gap-1.5 text-sm font-bold text-zinc-800">Buffer after a meeting<select name="providerBufferMinutes" defaultValue={profile.providerBufferMinutes} className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-base font-semibold"><option value="0">No buffer</option><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option></select></label></div></div><Button type="submit" disabled={pending}>Save public profile</Button></form>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-bold uppercase tracking-[0.12em] text-[#c66d3d]">2. Your offers</p><h2 className="mt-1 text-2xl font-extrabold text-zinc-900">Set a clear topic, duration, and price</h2></div><Button type="button" variant="outline" onClick={() => setOfferOpen((value) => !value)}><Plus className="mr-2 h-4 w-4" aria-hidden="true" />New offer</Button></div>{offerOpen && <form onSubmit={saveOffer} className="mt-5 grid gap-4 rounded-xl border border-[#c8dfdc] bg-[#e5f1ef] p-4"><div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1.5 text-sm font-bold text-zinc-800">Topic<select value={offerTopic} onChange={(event) => setOfferTopic(event.target.value)} className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-base">{(topics.length ? topics : DEFAULT_TOPIC_NAMES).map((topic) => <option key={topic}>{topic}</option>)}</select></label><label className="grid gap-1.5 text-sm font-bold text-zinc-800">Title<input value={offerTitle} onChange={(event) => setOfferTitle(event.target.value)} required minLength={4} maxLength={100} placeholder="e.g. Colombo photography walk" className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-base" /></label></div><label className="grid gap-1.5 text-sm font-bold text-zinc-800">What will people get from this meeting?<textarea value={offerDescription} onChange={(event) => setOfferDescription(event.target.value)} maxLength={900} rows={3} placeholder="A short, friendly explanation of the meeting." className="rounded-xl border border-stone-300 bg-white px-3 py-3 text-base" /></label><div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1.5 text-sm font-bold text-zinc-800">Meeting fee (LKR)<input value={offerPrice} onChange={(event) => setOfferPrice(event.target.value)} required type="number" min="100" max="500000" step="1" placeholder="3000" className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-base" /></label><label className="grid gap-1.5 text-sm font-bold text-zinc-800">Duration<select value={offerDuration} onChange={(event) => setOfferDuration(Number(event.target.value))} className="min-h-11 rounded-xl border border-stone-300 bg-white px-3 text-base">{DURATIONS.map((duration) => <option key={duration} value={duration}>{duration} minutes</option>)}</select></label></div><div className="flex gap-3"><Button type="submit" disabled={pending}>Save offer</Button><Button type="button" variant="outline" onClick={() => setOfferOpen(false)}>Cancel</Button></div></form>}{currentOffers.length ? <div className="mt-5 grid gap-3">{currentOffers.map((offer) => <article key={offer.id} className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${offer.active ? "border-stone-200 bg-white" : "border-stone-200 bg-stone-100"}`}><div><p className="font-extrabold text-zinc-900">{offer.title}</p><p className="mt-1 text-sm text-zinc-600">{offer.topic} · {offer.durationMinutes} min · {formatCents(offer.priceCents, "lkr")}</p>{offer.description && <p className="mt-2 max-w-2xl text-sm leading-5 text-zinc-600">{offer.description}</p>}</div><div className="flex gap-2"><Button type="button" size="md" variant="outline" disabled={pending} onClick={() => startTransition(async () => { const result = await setMeetingOfferActiveAction(offer.id, !offer.active); if (result.error) return toast(result.error, "error"); setCurrentOffers((items) => items.map((item) => item.id === offer.id ? { ...item, active: !item.active } : item)); updateReadiness(result.readiness); })}>{offer.active ? "Pause" : "Make live"}</Button><Button type="button" size="md" variant="outline" disabled={pending} onClick={() => startTransition(async () => { const result = await deleteMeetingOfferAction(offer.id); if (result.error) return toast(result.error, "error"); setCurrentOffers((items) => items.filter((item) => item.id !== offer.id)); updateReadiness(result.readiness); })}><X className="h-4 w-4" aria-label="Delete offer" /></Button></div></article>)}</div> : <p className="mt-5 rounded-xl border border-dashed border-stone-300 bg-[#f8f7f4] p-5 text-zinc-600">Add your first offer. People will see its price and duration before booking.</p>}</section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"><div><p className="text-sm font-bold uppercase tracking-[0.12em] text-[#c66d3d]">3. Places & times</p><h2 className="mt-1 text-2xl font-extrabold text-zinc-900">Choose safe public venues, then open your calendar</h2><p className="mt-2 text-sm leading-6 text-zinc-600">Only these approved venues appear to someone booking you. Exact venue details remain private until their payment is verified.</p></div><div className="mt-5 grid gap-3 sm:grid-cols-2">{locations.map((location) => { const selected = venues.includes(location.id); return <label key={location.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${selected ? "border-[#1d5c63] bg-[#e5f1ef]" : "border-stone-200 bg-white"}`}><input type="checkbox" checked={selected} onChange={() => setVenues((items) => selected ? items.filter((id) => id !== location.id) : [...items, location.id])} className="mt-1 h-4 w-4 accent-[#1d5c63]" /><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#c66d3d]" aria-hidden="true" /><span><span className="block font-bold text-zinc-900">{location.name}</span><span className="text-sm text-zinc-600">{location.city}</span></span></label>; })}</div>{locations.length === 0 && <p className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">There are no approved venues yet. An administrator needs to add one before your profile can be published.</p>}<div className="mt-5 flex flex-wrap gap-3"><Button type="button" disabled={pending || !venues.length} onClick={saveVenues}>Save venues</Button><Button href="/schedule" variant="outline">Set weekly availability</Button><Link href="/dashboard" className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-[#174b51] underline underline-offset-4">Update private contact</Link></div></section>

      {profile.providerPublished && <div className="flex flex-wrap gap-3"><Button href={`/people/${publicProfileId}`} variant="outline"><Eye className="mr-2 h-4 w-4" aria-hidden="true" />Preview public profile</Button><Button href="/explore" variant="outline">Discover people</Button></div>}
    </main>
  );
}
