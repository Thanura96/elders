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
      className="relative inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-zinc-700 transition-colors hover:bg-[#e5f1ef] hover:text-[#174b51] focus:outline-none focus:ring-2 focus:ring-[#c66d3d]"
      aria-label={`Notifications${count > 0 ? `, ${count} unread` : ""}`}
    >
      <Bell className="h-5 w-5" aria-hidden="true" />
      <span className="hidden xl:inline">Notifications</span>
      {count > 0 && (
        <span className="absolute -right-1 -top-1 flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-[#c66d3d] px-1 text-[11px] font-extrabold text-white xl:static xl:ml-0">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </Link>
  );
}
