"use client";

import React from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  LogOut,
  Compass,
  LayoutDashboard,
  User,
  CalendarDays,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import NotificationBell from "@/components/notifications/NotificationBell";
import { isProvider, roleLabel } from "@/lib/capabilities";
import { PRODUCT_NAME } from "@/constants/topics";

interface AppNavbarProps {
  user?: {
    name?: string | null;
    email?: string | null;
    role?: "MEMBER" | "PROVIDER" | "ADMIN";
    capabilities?: string[];
  };
}

export const AppNavbar: React.FC<AppNavbarProps> = ({ user }) => {
  return (
    <header className="w-full bg-blue-900 text-white border-b-4 border-amber-500 shadow-md">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between flex-wrap gap-4">
        <Link
          href="/"
          className="text-2xl sm:text-3xl font-extrabold tracking-tight hover:text-amber-300 focus:outline-none focus:ring-4 focus:ring-amber-400 focus:ring-offset-4 focus:ring-offset-blue-900 rounded-lg p-1"
          aria-label={`${PRODUCT_NAME} homepage`}
        >
          {PRODUCT_NAME}
        </Link>

        <nav className="flex items-center gap-4 sm:gap-6" aria-label="Main Navigation">
          {user ? (
            <>
              <Link
                href="/explore"
                className="flex items-center gap-2 text-lg font-bold hover:text-amber-300 p-2 rounded-lg hover:bg-blue-800 transition-colors focus:outline-none focus:ring-4 focus:ring-amber-400"
              >
                <Compass className="w-6 h-6" />
                <span>Discover People</span>
              </Link>

              <Link
                href="/topics"
                className="flex items-center gap-2 text-lg font-bold hover:text-amber-300 p-2 rounded-lg hover:bg-blue-800 transition-colors focus:outline-none focus:ring-4 focus:ring-amber-400"
              >
                <Sparkles className="w-6 h-6" />
                <span>Topics</span>
              </Link>

              <Link
                href="/bookings"
                className="flex items-center gap-2 text-lg font-bold hover:text-amber-300 p-2 rounded-lg hover:bg-blue-800 transition-colors focus:outline-none focus:ring-4 focus:ring-amber-400"
              >
                <CalendarDays className="w-6 h-6" />
                <span>My Meetings</span>
              </Link>

              {isProvider(user) && (
                <Link
                  href="/schedule"
                  className="flex items-center gap-2 text-lg font-bold hover:text-amber-300 p-2 rounded-lg hover:bg-blue-800 transition-colors focus:outline-none focus:ring-4 focus:ring-amber-400"
                >
                  <CalendarDays className="w-6 h-6" />
                  <span>Availability</span>
                </Link>
              )}

              {user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="flex items-center gap-2 text-lg font-bold hover:text-amber-300 p-2 rounded-lg hover:bg-blue-800 transition-colors focus:outline-none focus:ring-4 focus:ring-amber-400"
                >
                  <ShieldCheck className="w-6 h-6" />
                  <span>Admin</span>
                </Link>
              )}

              <NotificationBell />

              <Link
                href="/dashboard"
                className="flex items-center gap-2 text-lg font-bold hover:text-amber-300 p-2 rounded-lg hover:bg-blue-800 transition-colors focus:outline-none focus:ring-4 focus:ring-amber-400"
              >
                <LayoutDashboard className="w-6 h-6" />
                <span>My Profile</span>
              </Link>

              <div className="flex items-center gap-3 bg-blue-800 border-2 border-blue-700 px-4 py-2 rounded-xl">
                <User className="w-6 h-6 text-amber-300" />
                <div className="flex flex-col text-left">
                  <span className="text-base font-bold leading-none">{user.name}</span>
                  <span className="text-xs font-semibold text-amber-300 mt-0.5 tracking-wide uppercase">
                    {roleLabel(user.role)}
                  </span>
                </div>
              </div>

              <button
                onClick={() => signOut({ callbackUrl: "/login" })}
                className="flex items-center gap-2 bg-red-700 hover:bg-red-800 text-white font-extrabold text-lg px-5 py-2.5 rounded-xl border-2 border-transparent transition-colors focus:outline-none focus:ring-4 focus:ring-amber-400 cursor-pointer min-h-[48px]"
              >
                <LogOut className="w-5 h-5" />
                <span>Log Out</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-4">
              <Link
                href="/login"
                className="text-lg font-bold hover:text-amber-300 px-4 py-2 rounded-lg hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-amber-400"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className="bg-amber-500 hover:bg-amber-600 text-zinc-950 font-extrabold text-lg px-6 py-2.5 rounded-xl transition-colors focus:outline-none focus:ring-4 focus:ring-blue-850"
              >
                Join Now
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
};

export default AppNavbar;
