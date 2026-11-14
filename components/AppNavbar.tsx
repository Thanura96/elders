"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  Bell,
  CalendarDays,
  ChevronDown,
  Compass,
  HandHeart,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings2,
  Wallet,
} from "lucide-react";
import NotificationBell from "@/components/notifications/NotificationBell";
import { isProvider } from "@/lib/capabilities";
import { PRODUCT_NAME } from "@/constants/topics";

interface AppNavbarProps {
  user?: {
    name?: string | null;
    email?: string | null;
    role?: "MEMBER" | "PROVIDER" | "ADMIN";
    capabilities?: string[];
  };
}

type NavItem = { href: string; label: string; icon?: typeof Compass };

function NavLinks({ items, mobile = false }: { items: NavItem[]; mobile?: boolean }) {
  return (
    <div className={mobile ? "grid gap-1" : "hidden items-center gap-1 lg:flex"}>
      {items.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-zinc-700 transition-colors hover:bg-[#e5f1ef] hover:text-[#174b51] focus:outline-none focus:ring-2 focus:ring-[#c66d3d] ${mobile ? "text-base" : "whitespace-nowrap"}`}
        >
          {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
          {label}
        </Link>
      ))}
    </div>
  );
}

export default function AppNavbar({ user }: AppNavbarProps) {
  const provider = Boolean(user && isProvider(user));
  const publicLinks: NavItem[] = [
    { href: "/explore", label: "Discover People", icon: Compass },
    { href: "/#how-it-works", label: "How It Works" },
    { href: "/topics", label: "Topics" },
    { href: "/offer", label: "Offer Meetings", icon: HandHeart },
  ];
  const memberLinks: NavItem[] = [
    { href: "/explore", label: "Discover People", icon: Compass },
    { href: "/bookings", label: "My Meetings", icon: CalendarDays },
    { href: "/offer", label: provider ? "My Offers" : "Offer Meetings", icon: HandHeart },
    ...(provider
      ? [
          { href: "/schedule", label: "My Availability", icon: Settings2 },
          { href: "/earnings", label: "My Earnings", icon: Wallet },
        ]
      : []),
    { href: "/dashboard", label: "My Activity", icon: LayoutDashboard },
  ];
  const links = user ? memberLinks : publicLinks;

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-[#f8f7f4]/95 backdrop-blur supports-[backdrop-filter]:bg-[#f8f7f4]/85">
      <div className="mx-auto flex min-h-[72px] max-w-6xl items-center justify-between gap-3 px-5 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-2 rounded-lg py-2 text-xl font-extrabold tracking-tight text-[#174b51] focus:outline-none focus:ring-2 focus:ring-[#c66d3d]" aria-label={`${PRODUCT_NAME} home`}>
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#1d5c63] text-white shadow-sm">
            <HandHeart className="h-5 w-5" aria-hidden="true" />
          </span>
          {PRODUCT_NAME}
        </Link>

        <nav className="hidden flex-1 justify-center" aria-label="Primary navigation">
          <NavLinks items={links} />
        </nav>

        {user ? (
          <div className="hidden items-center gap-1 lg:flex">
            <NotificationBell />
            {user.role === "ADMIN" && (
              <Link href="/admin" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-[#e5f1ef] hover:text-[#174b51] focus:outline-none focus:ring-2 focus:ring-[#c66d3d]">
                Admin
              </Link>
            )}
            <details className="relative">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-stone-100 focus:outline-none focus:ring-2 focus:ring-[#c66d3d]">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-[#e5f1ef] text-xs font-extrabold text-[#174b51]" aria-hidden="true">
                  {(user.name || "U").slice(0, 1).toUpperCase()}
                </span>
                <span className="max-w-28 truncate">{user.name || "Account"}</span>
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </summary>
              <div className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-52 rounded-xl border border-stone-200 bg-white p-2 shadow-lg">
                <Link href="/dashboard" className="flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold hover:bg-stone-100">Profile & settings</Link>
                <button onClick={() => signOut({ callbackUrl: "/login" })} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-semibold text-rose-800 hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-[#c66d3d]">
                  <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
                </button>
              </div>
            </details>
          </div>
        ) : (
          <div className="hidden items-center gap-2 lg:flex">
            <Link href="/login" className="inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold text-zinc-700 hover:text-[#174b51] focus:outline-none focus:ring-2 focus:ring-[#c66d3d]">Sign In</Link>
            <Link href="/signup" className="inline-flex min-h-11 items-center rounded-xl bg-[#1d5c63] px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#174b51] focus:outline-none focus:ring-2 focus:ring-[#c66d3d]">Create Account</Link>
          </div>
        )}

        <details className="relative lg:hidden">
          <summary className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-lg border border-stone-200 bg-white text-[#174b51] focus:outline-none focus:ring-2 focus:ring-[#c66d3d]" aria-label="Open navigation">
            <Menu className="h-5 w-5" aria-hidden="true" />
          </summary>
          <nav className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[min(22rem,calc(100vw-2.5rem))] rounded-xl border border-stone-200 bg-white p-3 shadow-xl" aria-label="Mobile navigation">
            <NavLinks items={links} mobile />
            <div className="my-2 border-t border-stone-200" />
            {user ? (
              <div className="grid gap-1">
                <Link href="/notifications" className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-base font-semibold text-zinc-700 hover:bg-[#e5f1ef]"><Bell className="h-4 w-4" aria-hidden="true" /> Notifications</Link>
                {user.role === "ADMIN" && <Link href="/admin" className="flex min-h-11 items-center rounded-lg px-3 text-base font-semibold text-zinc-700 hover:bg-[#e5f1ef]">Admin</Link>}
                <button onClick={() => signOut({ callbackUrl: "/login" })} className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-left text-base font-semibold text-rose-800 hover:bg-rose-50"><LogOut className="h-4 w-4" aria-hidden="true" /> Sign out</button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/login" className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#1d5c63] text-sm font-bold text-[#174b51]">Sign In</Link>
                <Link href="/signup" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#1d5c63] text-sm font-bold text-white">Create Account</Link>
              </div>
            )}
          </nav>
        </details>
      </div>
    </header>
  );
}
