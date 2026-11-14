"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { createBookingAction } from "@/app/actions/booking";
import { formatCents } from "@/lib/money";

interface MeetingLocationOption {
  id: string;
  name: string;
  address: string;
  city: string;
}

interface BookingFormProps {
  providerId: string;
  providerName: string;
  offers: {
    id: string;
    topic: string;
    title: string;
    description: string | null;
    priceCents: number;
    durationMinutes: number;
  }[];
  platformFeeBps: number;
  currency: string;
  locations: MeetingLocationOption[];
  minimumNoticeHours: number;
  maxBookingDays: number;
}

type BookingStep = 1 | 2 | 3 | 4;

const steps = [
  { label: "Meeting", helper: "Topic & length" },
  { label: "Time", helper: "Pick a slot" },
  { label: "Venue", helper: "Public place" },
  { label: "Review", helper: "Then pay" },
] as const;

function utcDateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

function formatSlotLabel(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatDateButton(date: string) {
  const value = new Date(`${date}T12:00:00Z`);
  return {
    weekday: new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" }).format(value),
    day: new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: "UTC" }).format(value),
    month: new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(value),
  };
}

function BookingStepper({ step, onStepChange }: { step: BookingStep; onStepChange: (step: BookingStep) => void }) {
  const activeStep = steps[step - 1];
  const progress = ((step - 1) / (steps.length - 1)) * 100;

  return (
    <section className="rounded-2xl border border-stone-200 bg-[#f8f7f4] p-4 sm:p-5" aria-label="Booking progress">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.12em] text-[#c66d3d]">Step {step} of {steps.length}</p>
          <p className="mt-1 text-lg font-extrabold text-zinc-900">{activeStep.label}: {activeStep.helper}</p>
        </div>
        <span className="rounded-full bg-white px-3 py-1.5 text-sm font-bold text-zinc-600 shadow-sm">{Math.round(progress)}% complete</span>
      </div>

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-stone-200" aria-hidden="true">
        <div className="h-full rounded-full bg-[#1d5c63] transition-[width] duration-300" style={{ width: `${progress}%` }} />
      </div>

      <ol className="mt-4 grid grid-cols-4 gap-1" aria-label={`Step ${step} of ${steps.length}: ${activeStep.label}`}>
        {steps.map((item, index) => {
          const itemStep = (index + 1) as BookingStep;
          const complete = itemStep < step;
          const current = itemStep === step;
          const canReturn = complete;

          return (
            <li key={item.label} aria-current={current ? "step" : undefined} className="min-w-0">
              <button
                type="button"
                onClick={() => canReturn && onStepChange(itemStep)}
                disabled={!canReturn}
                aria-label={canReturn ? `Edit ${item.label}` : item.label}
                className={`flex w-full flex-col items-center gap-1 rounded-lg px-1 py-1 text-center focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30 disabled:cursor-default ${canReturn ? "cursor-pointer" : ""}`}
              >
                <span className={`grid h-8 w-8 place-items-center rounded-full text-sm font-extrabold ${complete ? "bg-[#1d5c63] text-white" : current ? "bg-[#fff0e8] text-[#924620] ring-1 ring-[#c66d3d]" : "bg-stone-200 text-zinc-500"}`}>
                  {complete ? <Check className="h-4 w-4" aria-hidden="true" /> : index + 1}
                </span>
                <span className={`text-xs font-bold sm:text-sm ${current ? "text-zinc-900" : "text-zinc-500"}`}>{item.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function StepHeading({ eyebrow, title, children }: { eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.12em] text-[#c66d3d]">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-zinc-900 sm:text-3xl">{title}</h2>
      <p className="mt-2 text-base leading-6 text-zinc-600">{children}</p>
    </div>
  );
}

export default function BookingForm({
  providerId,
  providerName,
  offers,
  platformFeeBps,
  currency,
  locations,
  minimumNoticeHours,
  maxBookingDays,
}: BookingFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [step, setStep] = useState<BookingStep>(1);
  const [date, setDate] = useState(() => {
    const initial = new Date();
    initial.setUTCHours(initial.getUTCHours() + Math.max(1, minimumNoticeHours));
    return utcDateString(initial);
  });
  const [slotIso, setSlotIso] = useState("");
  const [offerId, setOfferId] = useState(offers[0]?.id ?? "");
  const [locationId, setLocationId] = useState(locations[0]?.id ?? "");
  const [openSlots, setOpenSlots] = useState<string[]>([]);
  const [timezone, setTimezone] = useState("UTC");
  const [loadingTimes, setLoadingTimes] = useState(true);
  const [error, setError] = useState("");
  const selectedOffer = offers.find((offer) => offer.id === offerId) ?? offers[0];
  const topic = selectedOffer?.topic ?? "";
  const durationMinutes = selectedOffer?.durationMinutes ?? 60;
  const priceCents = selectedOffer?.priceCents ?? 0;
  const platformFeeCents = Math.floor((priceCents * platformFeeBps) / 10_000);
  const totalAmountCents = priceCents + platformFeeCents;
  const minDate = useMemo(() => {
    const min = new Date();
    min.setUTCHours(min.getUTCHours() + Math.max(1, minimumNoticeHours));
    return utcDateString(min);
  }, [minimumNoticeHours]);
  const maxDate = useMemo(() => {
    const max = new Date();
    max.setUTCDate(max.getUTCDate() + maxBookingDays);
    return utcDateString(max);
  }, [maxBookingDays]);
  const quickDates = useMemo(() => {
    const first = new Date(`${minDate}T12:00:00Z`);
    return Array.from({ length: 7 }, (_, index) => {
      const next = new Date(first);
      next.setUTCDate(next.getUTCDate() + index);
      return utcDateString(next);
    });
  }, [minDate]);
  const selectedLocation = locations.find((location) => location.id === locationId);

  useEffect(() => {
    let cancelled = false;

    const loadAvailability = async () => {
      setLoadingTimes(true);
      setError("");
      setSlotIso("");
      try {
        const response = await fetch(
          `/api/sessions/availability?providerId=${encodeURIComponent(providerId)}&date=${encodeURIComponent(date)}&durationMinutes=${durationMinutes}`,
          { cache: "no-store" }
        );
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Unable to load available times.");
        if (!cancelled) {
          setOpenSlots(result.openSlots ?? []);
          setTimezone(result.timezone ?? "UTC");
        }
      } catch (availabilityError) {
        if (!cancelled) {
          setOpenSlots([]);
          setError(availabilityError instanceof Error ? availabilityError.message : "Unable to load available times.");
        }
      } finally {
        if (!cancelled) setLoadingTimes(false);
      }
    };

    loadAvailability();
    return () => {
      cancelled = true;
    };
  }, [date, providerId, durationMinutes]);

  const advance = (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (step === 1 && !selectedOffer) {
      setError("Choose a meeting offer to continue.");
      return;
    }
    if (step === 2 && !slotIso) {
      setError("Choose one of the available times to continue.");
      return;
    }
    if (step === 3 && !locationId) {
      setError("Choose an approved public meeting location to continue.");
      return;
    }
    setStep((current) => Math.min(4, current + 1) as BookingStep);
  };

  const submitBooking = () => {
    setError("");
    startTransition(async () => {
      try {
        const result = await createBookingAction({
          providerId,
          offerId: selectedOffer?.id,
          topic,
          scheduledAt: slotIso,
          durationMinutes,
          meetingLocationId: locationId,
        });
        if (result.error) {
          setError(result.error);
          toast(result.error, "error");
          setStep(3);
        } else if (result.sessionId) {
          toast(`Meeting reserved (${result.bookingReference}). Complete secure payment.`);
          router.push(`/payments/${result.sessionId}`);
        }
      } catch {
        const message = "We could not reserve this time. Please try again.";
        setError(message);
        toast(message, "error");
      }
    });
  };

  const bookingSummary = [
    { label: "With", value: providerName },
    { label: "Offer", value: selectedOffer?.title || "Choose an offer" },
    { label: "Length", value: `${durationMinutes} min` },
  ];

  return (
    <div className="flex flex-col gap-6">
      <BookingStepper step={step} onStepChange={(nextStep) => { setError(""); setStep(nextStep); }} />

      {step < 4 && (
        <section className="flex flex-wrap gap-x-5 gap-y-2 rounded-xl border border-[#c8dfdc] bg-[#e5f1ef] px-4 py-3" aria-label="Current booking details">
          {bookingSummary.map((item) => (
            <p key={item.label} className="text-sm text-zinc-700">
              <span className="font-semibold text-zinc-600">{item.label}: </span>
              <span className="font-bold text-zinc-900">{item.value}</span>
            </p>
          ))}
        </section>
      )}

      {step === 4 ? (
        <section className="rounded-2xl border border-stone-200 bg-[#f8f7f4] p-5 sm:p-6" aria-label="Review booking">
          <StepHeading eyebrow="Almost there" title="Review before you pay">
            Your selected time will be held for 20 minutes while you complete secure payment. Use Edit if anything needs changing.
          </StepHeading>

          <dl className="mt-6 divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white px-4 text-base sm:px-5">
            {[
              { label: "Meeting with", value: providerName, target: 1 as BookingStep },
              { label: "Meeting", value: selectedOffer?.title ?? topic, target: 1 as BookingStep },
              { label: "Date & time", value: slotIso ? `${formatSlotLabel(slotIso, timezone)} (${timezone})` : "—", target: 2 as BookingStep },
              { label: "Duration", value: `${durationMinutes} minutes`, target: 1 as BookingStep },
              { label: "Venue", value: selectedLocation ? `${selectedLocation.name}, ${selectedLocation.city}` : "—", target: 3 as BookingStep },
            ].map((item) => (
              <div key={item.label} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
                <dt className="font-semibold text-zinc-600">{item.label}</dt>
                <dd className="flex items-center justify-between gap-4 sm:justify-end">
                  <span className="font-bold text-zinc-900 sm:text-right">{item.value}</span>
                  <button type="button" onClick={() => setStep(item.target)} className="shrink-0 text-sm font-extrabold text-[#174b51] underline decoration-[#c66d3d] decoration-2 underline-offset-4 focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30">
                    Edit
                  </button>
                </dd>
              </div>
            ))}
          </dl>

          <dl className="mt-4 rounded-xl border border-stone-200 bg-white p-4 text-sm">
            <div className="flex justify-between gap-4 py-1.5"><dt className="text-zinc-600">Meeting fee</dt><dd className="font-semibold text-zinc-900">{formatCents(priceCents, currency)}</dd></div>
            <div className="flex justify-between gap-4 py-1.5"><dt className="text-zinc-600">Connected fee</dt><dd className="font-semibold text-zinc-900">{formatCents(platformFeeCents, currency)}</dd></div>
            <div className="mt-2 flex justify-between gap-4 border-t border-stone-200 pt-3 text-lg"><dt className="font-extrabold text-zinc-900">Total</dt><dd className="font-extrabold text-[#174b51]">{formatCents(totalAmountCents, currency)}</dd></div>
          </dl>

          <div className="mt-4 flex gap-3 rounded-xl border border-[#c8dfdc] bg-[#e5f1ef] p-4 text-sm leading-6 text-zinc-700">
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#1d5c63]" aria-hidden="true" />
            <p>Meet in the approved public venue. Full meeting details and confirmed contact information stay protected until payment is verified.</p>
          </div>

          {error && <p className="mt-5 rounded-xl border border-rose-300 bg-rose-50 p-4 font-semibold text-rose-900" role="alert">{error}</p>}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button type="button" variant="outline" size="lg" onClick={() => setStep(3)} disabled={pending}>
              <ArrowLeft className="mr-2 h-5 w-5" aria-hidden="true" />Back
            </Button>
            <Button type="button" size="lg" className="flex-1" onClick={submitBooking} disabled={pending}>
              {pending ? "Holding your time…" : "Continue to secure payment"}<ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
        </section>
      ) : (
        <form onSubmit={advance} noValidate className="flex flex-col gap-6">
          {step === 1 && (
            <fieldset className="space-y-6">
              <legend className="sr-only">Meeting details</legend>
              <StepHeading eyebrow="Start here" title="Choose a meeting offer">
                Each offer has a clear topic, duration, and price. You can change your choice before payment.
              </StepHeading>

              <div className="grid gap-3" role="radiogroup" aria-label="Meeting offers">
                {offers.map((offer) => {
                  const selected = offer.id === selectedOffer?.id;
                  return (
                    <button key={offer.id} type="button" role="radio" aria-checked={selected} onClick={() => setOfferId(offer.id)} className={`flex min-h-24 flex-col gap-2 rounded-xl border p-4 text-left focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30 sm:flex-row sm:items-start sm:justify-between ${selected ? "border-[#1d5c63] bg-[#e5f1ef]" : "border-stone-300 bg-white hover:border-[#1d5c63]"}`}>
                      <span><span className="block text-lg font-extrabold text-zinc-900">{offer.title}</span><span className="mt-1 block text-sm font-semibold text-[#174b51]">{offer.topic} · {offer.durationMinutes} minutes</span>{offer.description && <span className="mt-2 block max-w-xl text-sm leading-5 text-zinc-600">{offer.description}</span>}</span>
                      <span className="shrink-0 text-lg font-extrabold text-[#174b51]">{formatCents(offer.priceCents, currency)}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          {step === 2 && (
            <fieldset className="space-y-6">
              <legend className="sr-only">Choose a time</legend>
              <StepHeading eyebrow="Choose a time" title="Pick a time that works for you">
                Only open times are shown. All times on this page are in {providerName}&apos;s timezone: <strong className="font-bold text-zinc-800">{timezone}</strong>.
              </StepHeading>

              <div>
                <p className="text-sm font-bold text-zinc-800">Choose a day</p>
                <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-7" role="radiogroup" aria-label="Quick date choices">
                  {quickDates.map((value) => {
                    const label = formatDateButton(value);
                    const selected = value === date;
                    return (
                      <button key={value} type="button" role="radio" aria-checked={selected} onClick={() => setDate(value)} className={`flex min-h-18 flex-col items-center justify-center rounded-xl border px-2 py-2 focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30 ${selected ? "border-[#1d5c63] bg-[#e5f1ef] text-[#174b51]" : "border-stone-300 bg-white text-zinc-700 hover:border-[#1d5c63]"}`}>
                        <span className="text-xs font-bold uppercase tracking-wide">{label.weekday}</span>
                        <span className="text-xl font-extrabold">{label.day}</span>
                        <span className="text-xs font-semibold">{label.month}</span>
                      </button>
                    );
                  })}
                </div>
                <label htmlFor="booking-date" className="mt-4 flex items-center gap-2 text-sm font-bold text-zinc-800">
                  <CalendarDays className="h-4 w-4 text-[#174b51]" aria-hidden="true" />Choose another date
                </label>
                <input id="booking-date" type="date" value={date} min={minDate} max={maxDate} onChange={(event) => setDate(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30" />
              </div>

              <div aria-live="polite">
                <p className="text-sm font-bold text-zinc-800">Available times <span className="font-medium text-zinc-500">({timezone})</span></p>
                {loadingTimes ? (
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3" aria-label="Loading available times">
                    {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-14 animate-pulse rounded-xl bg-stone-200" />)}
                  </div>
                ) : openSlots.length === 0 ? (
                  <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-base leading-6 text-amber-950">No open times on this date. Choose another day above; availability updates as you switch dates.</p>
                ) : (
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2" role="listbox" aria-label="Available times">
                    {openSlots.map((iso) => {
                      const selected = slotIso === iso;
                      return (
                        <button key={iso} type="button" role="option" aria-selected={selected} onClick={() => setSlotIso(iso)} className={`flex min-h-14 items-center justify-between rounded-xl border px-4 py-3 text-left text-base font-bold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30 ${selected ? "border-[#1d5c63] bg-[#e5f1ef] text-[#174b51]" : "border-stone-300 bg-white text-zinc-800 hover:border-[#1d5c63]"}`}>
                          <span><Clock3 className="mr-2 inline h-4 w-4" aria-hidden="true" />{formatSlotLabel(iso, timezone)}</span>
                          {selected && <Check className="h-5 w-5" aria-label="Selected" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </fieldset>
          )}

          {step === 3 && (
            <fieldset className="space-y-6">
              <legend className="sr-only">Choose a venue</legend>
              <StepHeading eyebrow="Meet safely" title="Choose a public meeting venue">
                Select the city and approved venue that suits you. The full meeting details are shared once payment is verified.
              </StepHeading>

              {locations.length === 0 ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 font-semibold text-amber-950">No approved locations are available yet. An administrator must add a public venue before this meeting can be booked.</p>
              ) : (
                <div className="grid gap-3" role="radiogroup" aria-label="Public meeting venues">
                  {locations.map((location) => {
                    const selected = locationId === location.id;
                    return (
                      <button type="button" key={location.id} role="radio" aria-checked={selected} onClick={() => setLocationId(location.id)} className={`flex min-h-22 items-start justify-between gap-3 rounded-xl border p-4 text-left focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30 ${selected ? "border-[#1d5c63] bg-[#e5f1ef]" : "border-stone-300 bg-white hover:border-[#1d5c63]"}`}>
                        <span className="flex items-start gap-3">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#fff0e8] text-[#924620]"><MapPin className="h-5 w-5" aria-hidden="true" /></span>
                          <span>
                            <span className="block font-bold text-zinc-900">{location.name}</span>
                            <span className="mt-1 block text-sm text-zinc-600">{location.city} · Approved public venue</span>
                          </span>
                        </span>
                        {selected && <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#1d5c63] text-white"><Check className="h-4 w-4" aria-label="Selected" /></span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </fieldset>
          )}

          {error && <p className="rounded-xl border border-rose-300 bg-rose-50 p-4 font-semibold text-rose-900" role="alert">{error}</p>}

          <div className="flex flex-col gap-3 border-t border-stone-200 pt-6 sm:flex-row sm:justify-between">
            <Button type="button" variant="outline" size="lg" onClick={() => { setError(""); setStep((current) => Math.max(1, current - 1) as BookingStep); }} disabled={step === 1}>
              <ArrowLeft className="mr-2 h-5 w-5" aria-hidden="true" />Back
            </Button>
            <Button type="submit" size="lg" disabled={(step === 2 && loadingTimes) || (step === 3 && locations.length === 0)}>
              {step === 3 ? "Review your booking" : "Continue"}<ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
