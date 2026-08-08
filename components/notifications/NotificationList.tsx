"use client";

import React from "react";
import Link from "next/link";
import { Bell, Video, MessageSquare, Phone, CalendarDays, CreditCard, Flag } from "lucide-react";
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
  SESSION_INVITE: <Video className="w-6 h-6" aria-hidden="true" />,
  SESSION_STARTED: <Phone className="w-6 h-6" aria-hidden="true" />,
  NEW_MESSAGE: <MessageSquare className="w-6 h-6" aria-hidden="true" />,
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
      <div className="flex flex-col items-center gap-4 p-12 text-center">
        <Bell className="w-16 h-16 text-zinc-300" aria-hidden="true" />
        <p className="text-xl font-bold text-zinc-500">No notifications yet.</p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3" aria-label="Notifications">
      {notifications.map((n) => {
        const content = (
          <div
            className={`flex items-start gap-4 p-5 rounded-2xl border-3 transition-colors ${
              n.read
                ? "bg-white border-zinc-200 dark:bg-zinc-900 dark:border-zinc-800"
                : "bg-blue-50 border-blue-300 dark:bg-blue-950/30 dark:border-blue-700"
            }`}
          >
            <div
              className={`shrink-0 w-12 h-12 rounded-xl flex items-center justify-center ${
                n.read
                  ? "bg-zinc-100 text-zinc-600"
                  : "bg-blue-700 text-white"
              }`}
            >
              {typeIcons[n.type] || <Bell className="w-6 h-6" />}
            </div>
            <div className="flex-1 text-left">
              <h3 className="text-lg font-black text-zinc-950 dark:text-zinc-50">
                {n.title}
                {!n.read && (
                  <span className="ml-2 inline-block w-2.5 h-2.5 bg-blue-600 rounded-full" aria-label="Unread" />
                )}
              </h3>
              <p className="text-base font-semibold text-zinc-700 dark:text-zinc-300 mt-1">
                {n.body}
              </p>
              <time
                className="text-sm font-bold text-zinc-400 mt-2 block"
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
                className="block focus:outline-none focus:ring-4 focus:ring-amber-500/80 rounded-2xl"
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
