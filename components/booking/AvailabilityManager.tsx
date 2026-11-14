"use client";

import { useState, useTransition } from "react";
import { CalendarOff, CircleCheck, Clock3 } from "lucide-react";
import Button from "@/components/ui/button";
import {
  createAvailabilityAction,
  createAvailabilityExceptionAction,
  deleteAvailabilityAction,
  deleteAvailabilityExceptionAction,
  toggleAvailabilityAction,
} from "@/app/actions/availability";
import { useToast } from "@/components/ui/toast";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export type AvailabilityRow = { id: string; dayOfWeek: number; startTime: string; endTime: string; timezone: string; active: boolean };
export type AvailabilityExceptionRow = { id: string; dateYmd: string; note: string | null };

function formatTime(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return value;
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(2020, 0, 1, hours, minutes)));
}

export default function AvailabilityManager({ initial, initialExceptions, defaultTimezone, hasActiveOffer }: { initial: AvailabilityRow[]; initialExceptions: AvailabilityExceptionRow[]; defaultTimezone: string; hasActiveOffer: boolean }) {
  const { toast } = useToast();
  const [rows, setRows] = useState(initial);
  const [exceptions, setExceptions] = useState(initialExceptions);
  const [pending, startTransition] = useTransition();
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [timezone, setTimezone] = useState(defaultTimezone || "UTC");
  const [blockedDate, setBlockedDate] = useState("");
  const [blockedNote, setBlockedNote] = useState("");
  const activeRows = rows.filter((row) => row.active);
  const canReceiveBookings = hasActiveOffer && activeRows.length > 0;

  const addWindow = () => startTransition(async () => {
    const result = await createAvailabilityAction({ dayOfWeek, startTime, endTime, timezone, active: true });
    if (result.error) return toast(result.error, "error");
    if ("availability" in result && result.availability) {
      setRows((current) => [...current, result.availability].sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime)));
      toast("Availability added. Your profile will update when it is ready for bookings.");
    }
  });

  const addException = () => startTransition(async () => {
    const result = await createAvailabilityExceptionAction({ dateYmd: blockedDate, note: blockedNote });
    if (result.error) return toast(result.error, "error");
    if ("exception" in result && result.exception) {
      setExceptions((current) => [...current.filter((item) => item.dateYmd !== result.exception!.dateYmd), result.exception!].sort((a, b) => a.dateYmd.localeCompare(b.dateYmd)));
    }
    setBlockedDate(""); setBlockedNote("");
    toast("That date is now unavailable for new bookings.");
  });

  return (
    <section className="flex flex-col gap-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-sm font-bold uppercase tracking-[0.12em] text-[#c66d3d]">Your meeting times</p><h2 className="mt-1 text-2xl font-extrabold tracking-tight text-zinc-900">Open your calendar for bookings</h2><p className="mt-2 max-w-2xl text-base leading-6 text-zinc-600">Add recurring times when you are happy to meet. People only see slots that fit inside these windows and your booking rules.</p></div><span className={`inline-flex shrink-0 items-center gap-2 self-start rounded-full px-3 py-2 text-sm font-extrabold ${canReceiveBookings ? "bg-[#e5f1ef] text-[#174b51]" : "bg-[#fff0e8] text-[#924620]"}`}><CircleCheck className="h-4 w-4" aria-hidden="true" />{canReceiveBookings ? "Ready for bookings" : "Finish setup"}</span></div>

      <div className="grid gap-3 rounded-xl border border-stone-200 bg-[#f8f7f4] p-4 sm:grid-cols-2" aria-label="Booking readiness"><div className="flex items-start gap-3"><span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${hasActiveOffer ? "bg-[#1d5c63] text-white" : "bg-stone-200 text-zinc-500"}`}>{hasActiveOffer ? <CircleCheck className="h-4 w-4" aria-hidden="true" /> : "1"}</span><div><p className="font-bold text-zinc-900">Create a live meeting offer</p><p className="mt-0.5 text-sm leading-5 text-zinc-600">{hasActiveOffer ? "At least one offer is ready." : "Choose the topic, duration, and price people can book."}</p>{!hasActiveOffer && <Button href="/offer" variant="outline" size="md" className="mt-3 text-sm">Create offer</Button>}</div></div><div className="flex items-start gap-3"><span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${activeRows.length > 0 ? "bg-[#1d5c63] text-white" : "bg-stone-200 text-zinc-500"}`}>{activeRows.length > 0 ? <CircleCheck className="h-4 w-4" aria-hidden="true" /> : "2"}</span><div><p className="font-bold text-zinc-900">Add weekly availability</p><p className="mt-0.5 text-sm leading-5 text-zinc-600">{activeRows.length ? `${activeRows.length} active ${activeRows.length === 1 ? "window is" : "windows are"} visible to people booking you.` : "Add at least one time window below."}</p></div></div></div>

      <form onSubmit={(event) => { event.preventDefault(); addWindow(); }} className="rounded-xl border border-[#c8dfdc] bg-[#e5f1ef] p-4 sm:p-5"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white text-[#174b51]"><Clock3 className="h-5 w-5" aria-hidden="true" /></span><div><h3 className="font-extrabold text-zinc-900">Add a weekly time window</h3><p className="mt-1 text-sm leading-5 text-zinc-600">For example: every Tuesday, 9:00 AM–12:00 PM. Add separate windows whenever your schedule changes.</p></div></div><div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"><label className="flex flex-col gap-1 text-sm font-bold text-zinc-800">Day<select value={dayOfWeek} onChange={(event) => setDayOfWeek(Number(event.target.value))} className="min-h-12 rounded-xl border border-stone-300 bg-white px-3 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30">{DAYS.map((day, index) => <option key={day} value={index}>{day}</option>)}</select></label><label className="flex flex-col gap-1 text-sm font-bold text-zinc-800">From<input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} className="min-h-12 rounded-xl border border-stone-300 bg-white px-3 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30" /></label><label className="flex flex-col gap-1 text-sm font-bold text-zinc-800">Until<input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} className="min-h-12 rounded-xl border border-stone-300 bg-white px-3 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30" /></label><label className="flex flex-col gap-1 text-sm font-bold text-zinc-800">Your timezone<input value={timezone} onChange={(event) => setTimezone(event.target.value)} placeholder="Asia/Colombo" className="min-h-12 rounded-xl border border-stone-300 bg-white px-3 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30" /></label><div className="flex items-end"><Button type="submit" disabled={pending} className="min-h-12 w-full">{pending ? "Adding…" : "Add availability"}</Button></div></div><p className="mt-3 text-sm leading-5 text-zinc-600">Use the timezone where you meet people. Bookings are checked against it automatically.</p></form>

      {rows.length === 0 ? <div className="rounded-xl border border-dashed border-stone-300 bg-[#f8f7f4] p-5 text-center"><p className="font-bold text-zinc-900">No availability added yet</p><p className="mt-1 text-base leading-6 text-zinc-600">Add your first weekly window above to let people find a time with you.</p></div> : <div><div className="flex items-center justify-between gap-3"><h3 className="text-lg font-extrabold text-zinc-900">Your weekly availability</h3><span className="text-sm font-semibold text-zinc-600">{activeRows.length} active</span></div><ul className="mt-3 flex flex-col gap-3" aria-live="polite">{rows.map((row) => <li key={row.id} className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${row.active ? "border-stone-200 bg-white" : "border-stone-200 bg-stone-100"}`}><div className="flex items-start gap-3"><span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg ${row.active ? "bg-[#e5f1ef] text-[#174b51]" : "bg-stone-200 text-zinc-600"}`}><Clock3 className="h-5 w-5" aria-hidden="true" /></span><div><p className="text-base font-extrabold text-zinc-900">{DAYS[row.dayOfWeek]} · {formatTime(row.startTime)}–{formatTime(row.endTime)}</p><p className="mt-1 text-sm text-zinc-600">{row.timezone} · {row.active ? "People can book this time" : "Not currently visible"}</p></div></div><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="md" disabled={pending} onClick={() => startTransition(async () => { const result = await toggleAvailabilityAction(row.id, !row.active); if (result.error) toast(result.error, "error"); else if (result.availability) setRows((current) => current.map((item) => item.id === row.id ? { ...item, active: !item.active } : item)); })}>{row.active ? "Pause" : "Make available"}</Button><Button type="button" variant="outline" size="md" disabled={pending} onClick={() => startTransition(async () => { const result = await deleteAvailabilityAction(row.id); if (result.error) toast(result.error, "error"); else setRows((current) => current.filter((item) => item.id !== row.id)); })}>Delete</Button></div></li>)}</ul></div>}

      <section className="border-t border-stone-200 pt-6"><div className="flex items-start gap-3"><CalendarOff className="mt-0.5 h-5 w-5 text-[#c66d3d]" aria-hidden="true" /><div><h3 className="text-lg font-extrabold text-zinc-900">Block a specific date</h3><p className="mt-1 text-sm leading-5 text-zinc-600">Use this for holidays, travel, or any day your normal weekly times do not apply.</p></div></div><form onSubmit={(event) => { event.preventDefault(); addException(); }} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto]"><label className="grid gap-1 text-sm font-bold text-zinc-800">Date<input required type="date" min={new Date().toISOString().slice(0, 10)} value={blockedDate} onChange={(event) => setBlockedDate(event.target.value)} className="min-h-11 rounded-xl border border-stone-300 px-3 text-base" /></label><label className="grid gap-1 text-sm font-bold text-zinc-800">Note <span className="font-medium text-zinc-500">(optional)</span><input value={blockedNote} onChange={(event) => setBlockedNote(event.target.value)} maxLength={180} placeholder="e.g. Away that day" className="min-h-11 rounded-xl border border-stone-300 px-3 text-base" /></label><div className="flex items-end"><Button type="submit" disabled={pending || !blockedDate} className="min-h-11">Block date</Button></div></form>{exceptions.length > 0 && <ul className="mt-4 flex flex-col gap-2">{exceptions.map((exception) => <li key={exception.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#f8f7f4] p-3"><div><p className="font-bold text-zinc-900">{new Date(`${exception.dateYmd}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "short", day: "numeric", timeZone: "UTC" })}</p>{exception.note && <p className="mt-1 text-sm text-zinc-600">{exception.note}</p>}</div><Button type="button" size="md" variant="outline" disabled={pending} onClick={() => startTransition(async () => { const result = await deleteAvailabilityExceptionAction(exception.id); if (result.error) toast(result.error, "error"); else setExceptions((current) => current.filter((item) => item.id !== exception.id)); })}>Remove</Button></li>)}</ul>}</section>
    </section>
  );
}
