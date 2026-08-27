"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Clock3, MapPin, ShieldCheck } from "lucide-react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { createBookingAction } from "@/app/actions/booking";
import { ALLOWED_DURATIONS } from "@/lib/availability";
import { formatCents } from "@/lib/money";

interface MeetingLocationOption { id: string; name: string; address: string; city: string }
interface BookingFormProps {
  providerId: string; providerName: string; topics: string[]; priceCents: number;
  platformFeeCents: number; totalAmountCents: number; currency: string; locations: MeetingLocationOption[];
}

const steps = ["Meeting", "Schedule", "Location", "Review"] as const;
function utcDateString(date: Date) { return date.toISOString().slice(0, 10); }
function formatSlotLabel(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

function BookingStepper({ step }: { step: number }) {
  return (
    <ol className="grid grid-cols-4 gap-1" aria-label="Booking progress">
      {steps.map((label, index) => {
        const current = index + 1 === step; const complete = index + 1 < step;
        return <li key={label} aria-current={current ? "step" : undefined} className="min-w-0">
          <div className="flex items-center gap-2"><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${complete ? "bg-[#1d5c63] text-white" : current ? "bg-[#fff0e8] text-[#924620] ring-1 ring-[#c66d3d]" : "bg-stone-100 text-zinc-500"}`}>{complete ? <Check className="h-4 w-4" aria-hidden="true" /> : index + 1}</span><span className={`hidden text-sm font-bold sm:inline ${current ? "text-zinc-900" : "text-zinc-500"}`}>{label}</span></div>
          {index < steps.length - 1 && <div className={`mt-2 h-0.5 ${complete ? "bg-[#1d5c63]" : "bg-stone-200"}`} />}
        </li>;
      })}
    </ol>
  );
}

export default function BookingForm({ providerId, providerName, topics, priceCents, platformFeeCents, totalAmountCents, currency, locations }: BookingFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [date, setDate] = useState(() => { const tomorrow = new Date(); tomorrow.setUTCDate(tomorrow.getUTCDate() + 1); return utcDateString(tomorrow); });
  const [slotIso, setSlotIso] = useState("");
  const [topic, setTopic] = useState(topics[0] ?? "");
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [locationId, setLocationId] = useState(locations[0]?.id ?? "");
  const [openSlots, setOpenSlots] = useState<string[]>([]);
  const [timezone, setTimezone] = useState("UTC");
  const [loadingTimes, setLoadingTimes] = useState(true);
  const [error, setError] = useState("");
  const minDate = useMemo(() => utcDateString(new Date()), []);
  const maxDate = useMemo(() => { const max = new Date(); max.setUTCDate(max.getUTCDate() + 60); return utcDateString(max); }, []);
  const selectedLocation = locations.find((location) => location.id === locationId);

  useEffect(() => {
    let cancelled = false;
    const loadAvailability = async () => {
      setLoadingTimes(true); setError(""); setSlotIso("");
      try {
        const response = await fetch(`/api/sessions/availability?providerId=${encodeURIComponent(providerId)}&date=${encodeURIComponent(date)}&durationMinutes=${durationMinutes}`, { cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Unable to load available times.");
        if (!cancelled) { setOpenSlots(result.openSlots ?? []); setTimezone(result.timezone ?? "UTC"); }
      } catch (availabilityError) {
        if (!cancelled) { setOpenSlots([]); setError(availabilityError instanceof Error ? availabilityError.message : "Unable to load available times."); }
      } finally { if (!cancelled) setLoadingTimes(false); }
    };
    loadAvailability();
    return () => { cancelled = true; };
  }, [date, providerId, durationMinutes]);

  const advance = (event: React.FormEvent) => {
    event.preventDefault(); setError("");
    if (step === 1 && !topic) { setError("Choose a shared-interest topic to continue."); return; }
    if (step === 2 && !slotIso) { setError("Choose one of the available times to continue."); return; }
    if (step === 3 && !locationId) { setError("Choose an approved public meeting location to continue."); return; }
    setStep((current) => Math.min(4, current + 1) as 1 | 2 | 3 | 4);
  };
  const submitBooking = () => {
    setError("");
    startTransition(async () => {
      try {
        const result = await createBookingAction({ providerId, topic, scheduledAt: slotIso, durationMinutes, meetingLocationId: locationId });
        if (result.error) { setError(result.error); toast(result.error, "error"); setStep(3); }
        else if (result.sessionId) { toast(`Meeting reserved (${result.bookingReference}). Complete secure payment.`); router.push(`/payments/${result.sessionId}`); }
      } catch { const message = "We could not reserve this time. Please try again."; setError(message); toast(message, "error"); }
    });
  };

  return (
    <div className="flex flex-col gap-7">
      <BookingStepper step={step} />
      {step === 4 ? (
        <section className="rounded-xl border border-stone-200 bg-[#f8f7f4] p-5 sm:p-6" aria-label="Review booking">
          <h2 className="text-2xl font-extrabold tracking-tight text-zinc-900">Review your meeting</h2>
          <p className="mt-1 text-sm text-zinc-600">Check the details before continuing to secure payment.</p>
          <dl className="mt-6 divide-y divide-stone-200 text-base">
            {[ ["Meeting with", providerName], ["Topic", topic], ["Date & time", slotIso ? `${formatSlotLabel(slotIso, timezone)} (${timezone})` : "—"], ["Duration", `${durationMinutes} minutes`], ["Location", selectedLocation ? `${selectedLocation.name}, ${selectedLocation.city}` : "—"] ].map(([label, value]) => <div key={label} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-8"><dt className="font-semibold text-zinc-600">{label}</dt><dd className="font-bold text-zinc-900 sm:text-right">{value}</dd></div>)}
          </dl>
          <dl className="mt-3 rounded-xl border border-stone-200 bg-white p-4 text-sm">
            <div className="flex justify-between gap-4 py-1.5"><dt className="text-zinc-600">Meeting fee</dt><dd className="font-semibold text-zinc-900">{formatCents(priceCents, currency)}</dd></div>
            <div className="flex justify-between gap-4 py-1.5"><dt className="text-zinc-600">Connected fee</dt><dd className="font-semibold text-zinc-900">{formatCents(platformFeeCents, currency)}</dd></div>
            <div className="mt-2 flex justify-between gap-4 border-t border-stone-200 pt-3 text-lg"><dt className="font-extrabold text-zinc-900">Total</dt><dd className="font-extrabold text-[#174b51]">{formatCents(totalAmountCents, currency)}</dd></div>
          </dl>
          <div className="mt-5 flex gap-3 rounded-xl border border-[#c8dfdc] bg-[#e5f1ef] p-4 text-sm leading-6 text-zinc-700"><ShieldCheck className="h-5 w-5 shrink-0 text-[#1d5c63]" aria-hidden="true" /><p>Meet in the approved public location. Exact venue details and any confirmed contact information remain protected until payment has been verified.</p></div>
          {error && <p className="mt-5 rounded-xl border border-rose-300 bg-rose-50 p-4 font-semibold text-rose-900" role="alert">{error}</p>}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row"><Button type="button" variant="outline" size="lg" onClick={() => setStep(3)} disabled={pending}><ArrowLeft className="mr-2 h-5 w-5" aria-hidden="true" />Back</Button><Button type="button" size="lg" className="flex-1" onClick={submitBooking} disabled={pending}>{pending ? "Reserving…" : "Continue to Payment"}<ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" /></Button></div>
        </section>
      ) : (
        <form onSubmit={advance} noValidate className="flex flex-col gap-6">
          {step === 1 && <fieldset className="space-y-6"><legend className="text-2xl font-extrabold tracking-tight text-zinc-900">What would you like to meet about?</legend><p className="-mt-3 text-base text-zinc-600">Choose a shared-interest topic and a meeting length.</p><div><label htmlFor="booking-topic" className="text-sm font-bold text-zinc-800">Topic</label><select id="booking-topic" value={topic} onChange={(event) => setTopic(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30">{topics.map((item) => <option key={item} value={item}>{item}</option>)}</select></div><div><label htmlFor="booking-duration" className="text-sm font-bold text-zinc-800">Meeting duration</label><div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">{ALLOWED_DURATIONS.map((duration) => <button type="button" key={duration} onClick={() => setDurationMinutes(duration)} aria-pressed={durationMinutes === duration} className={`min-h-12 rounded-xl border px-3 text-base font-bold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30 ${durationMinutes === duration ? "border-[#1d5c63] bg-[#e5f1ef] text-[#174b51]" : "border-stone-300 bg-white text-zinc-700 hover:border-[#1d5c63]"}`}>{duration} min</button>)}</div></div></fieldset>}
          {step === 2 && <fieldset className="space-y-6"><legend className="text-2xl font-extrabold tracking-tight text-zinc-900">Choose a time</legend><p className="-mt-3 text-base text-zinc-600">Only open times are available to select. Times are shown in the provider&apos;s timezone.</p><div><label htmlFor="booking-date" className="text-sm font-bold text-zinc-800">Date</label><input id="booking-date" type="date" value={date} min={minDate} max={maxDate} onChange={(event) => setDate(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30" /></div><div><p className="text-sm font-bold text-zinc-800">Available times <span className="font-medium text-zinc-500">({timezone})</span></p>{loadingTimes ? <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <div key={index} className="h-12 animate-pulse rounded-xl bg-stone-200" />)}</div> : openSlots.length === 0 ? <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-base leading-6 text-amber-950">No open times on this date. Try another day or check back when this provider adds availability.</p> : <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2" role="listbox" aria-label="Available times">{openSlots.map((iso) => <button key={iso} type="button" role="option" aria-selected={slotIso === iso} onClick={() => setSlotIso(iso)} className={`min-h-12 rounded-xl border px-4 py-3 text-left text-base font-bold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30 ${slotIso === iso ? "border-[#1d5c63] bg-[#e5f1ef] text-[#174b51]" : "border-stone-300 bg-white text-zinc-800 hover:border-[#1d5c63]"}`}><Clock3 className="mr-2 inline h-4 w-4" aria-hidden="true" />{formatSlotLabel(iso, timezone)}</button>)}</div>}</div></fieldset>}
          {step === 3 && <fieldset className="space-y-6"><legend className="text-2xl font-extrabold tracking-tight text-zinc-900">Choose a public meeting location</legend><p className="-mt-3 text-base text-zinc-600">Connected meetings take place at approved physical venues.</p>{locations.length === 0 ? <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 font-semibold text-amber-950">No approved locations are available yet. An administrator must add a public venue before this meeting can be booked.</p> : <div className="grid gap-3">{locations.map((location) => <button type="button" key={location.id} onClick={() => setLocationId(location.id)} aria-pressed={locationId === location.id} className={`flex min-h-20 items-start gap-3 rounded-xl border p-4 text-left focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30 ${locationId === location.id ? "border-[#1d5c63] bg-[#e5f1ef]" : "border-stone-300 bg-white hover:border-[#1d5c63]"}`}><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#fff0e8] text-[#924620]"><MapPin className="h-5 w-5" aria-hidden="true" /></span><span><span className="block font-bold text-zinc-900">{location.name}</span><span className="mt-1 block text-sm text-zinc-600">{location.city} · Public meeting venue</span></span></button>)}</div>}</fieldset>}
          {error && <p className="rounded-xl border border-rose-300 bg-rose-50 p-4 font-semibold text-rose-900" role="alert">{error}</p>}
          <div className="flex flex-col gap-3 border-t border-stone-200 pt-6 sm:flex-row sm:justify-between"><Button type="button" variant="outline" size="lg" onClick={() => { setError(""); setStep((current) => Math.max(1, current - 1) as 1 | 2 | 3 | 4); }} disabled={step === 1}><ArrowLeft className="mr-2 h-5 w-5" aria-hidden="true" />Back</Button><Button type="submit" size="lg" disabled={(step === 2 && loadingTimes) || (step === 3 && locations.length === 0)}>{step === 3 ? "Review booking" : "Continue"}<ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" /></Button></div>
        </form>
      )}
    </div>
  );
}
