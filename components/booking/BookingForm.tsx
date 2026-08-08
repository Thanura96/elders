"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarCheck } from "lucide-react";
import Button from "@/components/ui/button";
import BookingCalendar from "@/components/calendar/BookingCalendar";
import { useToast } from "@/components/ui/toast";
import { createBookingAction } from "@/app/actions/booking";

interface BookingFormProps {
  providerId: string;
  providerName: string;
  topics: string[];
}

function utcDateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

export default function BookingForm({ providerId, providerName, topics }: BookingFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [date, setDate] = useState(() => {
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    return utcDateString(tomorrow);
  });
  const [time, setTime] = useState("");
  const [topic, setTopic] = useState(topics[0] ?? "");
  const [bookedTimes, setBookedTimes] = useState<string[]>([]);
  const [loadingTimes, setLoadingTimes] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const minDate = useMemo(() => utcDateString(new Date()), []);
  const maxDate = useMemo(() => {
    const max = new Date();
    max.setUTCDate(max.getUTCDate() + 6);
    return utcDateString(max);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadAvailability = async () => {
      setLoadingTimes(true);
      setError("");
      try {
        const response = await fetch(
          `/api/sessions/availability?providerId=${encodeURIComponent(providerId)}&date=${encodeURIComponent(date)}`,
          { cache: "no-store" }
        );
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Unable to load available times.");
        if (!cancelled) {
          setBookedTimes(
            (result.bookedTimes as string[]).map((value) => value.slice(11, 16))
          );
        }
      } catch (availabilityError) {
        if (!cancelled) {
          setBookedTimes([]);
          setError(
            availabilityError instanceof Error
              ? availabilityError.message
              : "Unable to load available times."
          );
        }
      } finally {
        if (!cancelled) setLoadingTimes(false);
      }
    };
    loadAvailability();
    return () => {
      cancelled = true;
    };
  }, [date, providerId]);

  const submitBooking = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!topic || !time) {
      setError("Please select both a topic and an available time.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const result = await createBookingAction({
        providerId,
        topic,
        scheduledAt: `${date}T${time}:00.000Z`,
      });
      if (result.error) {
        setError(result.error);
        toast(result.error, "error");
      } else if (result.sessionId) {
        toast(`Your meeting with ${providerName} is reserved. Now complete secure payment.`);
        router.push(`/payments/${result.sessionId}`);
      }
    } catch {
      const message = "We could not reserve this time. Please try again.";
      setError(message);
      toast(message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submitBooking} className="flex flex-col gap-7" noValidate>
      <div className="flex flex-col gap-2">
        <label htmlFor="booking-topic" className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
          What would you like to discuss?
        </label>
        <select
          id="booking-topic"
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
          className="rounded-xl border-3 border-zinc-400 bg-white dark:bg-zinc-900 px-4 py-3 text-lg font-semibold text-zinc-900 dark:text-zinc-50 focus:outline-none focus:ring-4 focus:ring-amber-500/80 focus:border-blue-700 min-h-[56px]"
        >
          {topics.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      <BookingCalendar
        date={date}
        onDateChange={setDate}
        time={time}
        onTimeChange={setTime}
        bookedTimes={bookedTimes}
        loading={loadingTimes}
        minDate={minDate}
        maxDate={maxDate}
      />

      {error && (
        <p className="p-4 rounded-xl border-2 border-red-600 bg-red-50 text-red-800 font-bold text-lg" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between border-t-2 border-zinc-200 dark:border-zinc-700 pt-6">
        <p className="text-base font-semibold text-zinc-600 dark:text-zinc-400">
          <CalendarCheck className="w-5 h-5 inline mr-2" aria-hidden="true" />
          Payment is authorized now and released after the session is completed.
        </p>
        <Button type="submit" size="lg" disabled={submitting || loadingTimes} className="sm:min-w-72">
          {submitting ? "Reserving your time…" : "Continue to secure payment"}
          {!submitting && <ArrowRight className="w-6 h-6 ml-2" aria-hidden="true" />}
        </Button>
      </div>
    </form>
  );
}
