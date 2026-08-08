"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { getUnreadCountAction } from "@/app/actions/notification";

export default function NotificationBell() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const fetchCount = async () => {
      const result = await getUnreadCountAction();
      setCount(result.count);
    };
    fetchCount();
    const interval = setInterval(fetchCount, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <Link
      href="/notifications"
      className="relative flex items-center gap-2 text-lg font-bold hover:text-amber-300 p-2 rounded-lg hover:bg-blue-800 transition-colors focus:outline-none focus:ring-4 focus:ring-amber-400"
      aria-label={`Notifications${count > 0 ? `, ${count} unread` : ""}`}
    >
      <Bell className="w-6 h-6" aria-hidden="true" />
      <span className="hidden sm:inline">Alerts</span>
      {count > 0 && (
        <span className="absolute -top-1 -right-1 sm:static sm:ml-0 min-w-[22px] h-[22px] flex items-center justify-center bg-red-600 text-white text-xs font-black rounded-full px-1.5">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
