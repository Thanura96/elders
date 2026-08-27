"use client";

import React from "react";
import Link from "next/link";
import { Bell, CalendarDays, CreditCard, Flag } from "lucide-react";
import { markNotificationReadAction } from "@/app/actions/notification";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  read: boolean;
  sessionId: string | null;
  createdAt: Date;
}

interface NotificationListProps {
  notifications: NotificationItem[];
}

const typeIcons: Record<string, React.ReactNode> = {
  SESSION_INVITE: <CalendarDays className="w-6 h-6" aria-hidden="true" />,
  SESSION_STARTED: <CalendarDays className="w-6 h-6" aria-hidden="true" />,
  SESSION_ENDED: <Bell className="w-6 h-6" aria-hidden="true" />,
  BOOKING_REQUEST: <CalendarDays className="w-6 h-6" aria-hidden="true" />,
  BOOKING_CONFIRMED: <CalendarDays className="w-6 h-6" aria-hidden="true" />,
  BOOKING_CANCELLED: <CalendarDays className="w-6 h-6" aria-hidden="true" />,
  PAYMENT_RELEASED: <CreditCard className="w-6 h-6" aria-hidden="true" />,
  REPORT_SUBMITTED: <Flag className="w-6 h-6" aria-hidden="true" />,
  REPORT_RESOLVED: <Flag className="w-6 h-6" aria-hidden="true" />,
};

const bookingNotificationTypes = new Set([
  "BOOKING_REQUEST",
  "BOOKING_CONFIRMED",
  "BOOKING_CANCELLED",
  "PAYMENT_RELEASED",
]);
const adminNotificationTypes = new Set(["REPORT_SUBMITTED"]);

export default function NotificationList({ notifications }: NotificationListProps) {
  const handleClick = async (id: string) => {
    await markNotificationReadAction(id);
  };

  if (notifications.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
        <Bell className="h-12 w-12 text-zinc-300" aria-hidden="true" />
        <p className="text-lg font-extrabold text-zinc-900">No notifications yet.</p>
        <p className="text-base text-zinc-600">We&apos;ll let you know when there&apos;s an update about your meetings.</p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3" aria-label="Notifications">
      {notifications.map((n) => {
        const content = (
          <div
            className={`flex items-start gap-4 rounded-2xl border p-5 transition-colors ${
              n.read
                ? "bg-white border-stone-200"
                : "border-[#c8dfdc] bg-[#e5f1ef]"
            }`}
          >
            <div
              className={`shrink-0 w-12 h-12 rounded-xl flex items-center justify-center ${
                n.read
                  ? "bg-stone-100 text-zinc-600"
                  : "bg-[#1d5c63] text-white"
              }`}
            >
              {typeIcons[n.type] || <Bell className="w-6 h-6" />}
            </div>
            <div className="flex-1 text-left">
              <h3 className="text-lg font-extrabold text-zinc-900">
                {n.title}
                {!n.read && (
                  <span className="ml-2 inline-block h-2.5 w-2.5 rounded-full bg-[#c66d3d]" aria-label="Unread" />
                )}
              </h3>
              <p className="mt-1 text-base leading-6 text-zinc-700">
                {n.body}
              </p>
              <time
                className="mt-2 block text-sm font-medium text-zinc-500"
                dateTime={n.createdAt.toISOString()}
              >
                {new Date(n.createdAt).toLocaleString()}
              </time>
            </div>
          </div>
        );

        if (n.sessionId) {
          return (
            <li key={n.id}>
              <Link
                href={adminNotificationTypes.has(n.type) ? "/admin/reports" : bookingNotificationTypes.has(n.type) ? "/bookings" : `/payments/${n.sessionId}`}
                onClick={() => handleClick(n.id)}
                className="block rounded-2xl focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
              >
                {content}
              </Link>
            </li>
          );
        }

        return (
          <li key={n.id} onClick={() => handleClick(n.id)}>
            {content}
          </li>
        );
      })}
    </ul>
  );
}
