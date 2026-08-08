"use client";

import { CalendarDays, Clock3 } from "lucide-react";

const timeSlots = Array.from({ length: 32 }, (_, index) => {
  const minutes = 9 * 60 + index * 15;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;
});

function timeLabel(time: string) {
  const [hourText, minute] = time.split(":");
  const hour = Number(hourText);
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minute} ${suffix}`;
}

interface BookingCalendarProps {
  date: string;
  onDateChange: (date: string) => void;
  time: string;
  onTimeChange: (time: string) => void;
  bookedTimes: string[];
  loading: boolean;
  minDate: string;
  maxDate: string;
}

export default function BookingCalendar({
  date,
  onDateChange,
  time,
  onTimeChange,
  bookedTimes,
  loading,
  minDate,
  maxDate,
}: BookingCalendarProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <label htmlFor="booking-date" className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
          <CalendarDays className="w-5 h-5 inline mr-2" aria-hidden="true" />
          Choose a date
        </label>
        <input
          id="booking-date"
          type="date"
          min={minDate}
          max={maxDate}
          value={date}
          onChange={(event) => {
            onDateChange(event.target.value);
            onTimeChange("");
          }}
          className="rounded-xl border-3 border-zinc-400 bg-white dark:bg-zinc-900 px-4 py-3 text-lg font-semibold text-zinc-900 dark:text-zinc-50 focus:outline-none focus:ring-4 focus:ring-amber-500/80 focus:border-blue-700 min-h-[56px]"
        />
      </div>

      <div className="flex flex-col gap-3" aria-busy={loading}>
        <div>
          <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            <Clock3 className="w-5 h-5 inline mr-2" aria-hidden="true" />
            Choose a time
          </h3>
          <p className="text-base font-semibold text-zinc-600 dark:text-zinc-400 mt-1">
            Times are shown in UTC. Greyed-out times have already been reserved.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label="Loading available times">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="h-14 rounded-xl bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" role="group" aria-label="Available session times">
            {timeSlots.map((slot) => {
              const booked = bookedTimes.includes(slot);
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={booked}
                  onClick={() => onTimeChange(slot)}
                  aria-pressed={time === slot}
                  className={`min-h-[56px] rounded-xl border-3 px-3 text-base font-extrabold transition-colors focus:outline-none focus:ring-4 focus:ring-amber-500/80 ${
                    time === slot
                      ? "bg-blue-800 text-white border-blue-900"
                      : booked
                      ? "bg-zinc-100 text-zinc-400 border-zinc-300 cursor-not-allowed dark:bg-zinc-900 dark:border-zinc-700"
                      : "bg-white text-blue-900 border-blue-300 hover:bg-blue-50 dark:bg-zinc-900 dark:text-blue-200 dark:border-blue-700"
                  }`}
                >
                  {timeLabel(slot)}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
