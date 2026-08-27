"use client";

import { useState, useTransition } from "react";
import Button from "@/components/ui/button";
import {
  createAvailabilityAction,
  deleteAvailabilityAction,
  toggleAvailabilityAction,
} from "@/app/actions/availability";
import { useToast } from "@/components/ui/toast";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export type AvailabilityRow = {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  timezone: string;
  active: boolean;
};

export default function AvailabilityManager({
  initial,
  defaultTimezone,
}: {
  initial: AvailabilityRow[];
  defaultTimezone: string;
}) {
  const { toast } = useToast();
  const [rows, setRows] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [timezone, setTimezone] = useState(defaultTimezone || "UTC");

  const refreshFromServer = (next: AvailabilityRow[]) => setRows(next);

  const addWindow = () => {
    startTransition(async () => {
      const result = await createAvailabilityAction({
        dayOfWeek,
        startTime,
        endTime,
        timezone,
        active: true,
      });
      if (result.error) {
        toast(result.error, "error");
        return;
      }
      if (result.availability) {
        refreshFromServer(
          [...rows, result.availability].sort(
            (a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime)
          )
        );
        toast("Availability window added.");
      }
    });
  };

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <h2 className="text-xl font-extrabold text-zinc-900">Weekly availability</h2>
        <p className="mt-1 text-base leading-6 text-zinc-600">
          Members can only book times inside active windows. Times use your timezone.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-stone-200 bg-[#f8f7f4] p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="flex flex-col gap-1 text-sm font-bold text-zinc-800">
          Day
          <select
            value={dayOfWeek}
            onChange={(e) => setDayOfWeek(Number(e.target.value))}
            className="min-h-[48px] rounded-xl border border-stone-300 bg-white px-3 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
          >
            {DAYS.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold text-zinc-800">
          Start
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="min-h-[48px] rounded-xl border border-stone-300 bg-white px-3 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold text-zinc-800">
          End
          <input
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="min-h-[48px] rounded-xl border border-stone-300 bg-white px-3 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-bold text-zinc-800">
          Timezone
          <input
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            placeholder="Asia/Colombo"
            className="min-h-[48px] rounded-xl border border-stone-300 bg-white px-3 text-base font-semibold focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
          />
        </label>
        <div className="flex items-end">
          <Button type="button" onClick={addWindow} disabled={pending} className="w-full min-h-[48px]">
            Add window
          </Button>
        </div>
      </div>

      {rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-300 bg-[#f8f7f4] p-5 text-base leading-6 text-zinc-600">
          Add the times you&apos;re available to meet. Members can book you once at least one active window is listed.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <li
              key={row.id}
              className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                row.active ? "border-stone-200 bg-white" : "border-stone-200 bg-stone-100 opacity-70"
              }`}
            >
              <p className="text-base font-bold text-zinc-900">
                {DAYS[row.dayOfWeek]} · {row.startTime}–{row.endTime} · {row.timezone}
                {!row.active && " (disabled)"}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const result = await toggleAvailabilityAction(row.id, !row.active);
                      if (result.error) toast(result.error, "error");
                      else if (result.availability) {
                        setRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, active: !row.active } : r))
                        );
                      }
                    })
                  }
                >
                  {row.active ? "Disable" : "Enable"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const result = await deleteAvailabilityAction(row.id);
                      if (result.error) toast(result.error, "error");
                      else setRows((prev) => prev.filter((r) => r.id !== row.id));
                    })
                  }
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
