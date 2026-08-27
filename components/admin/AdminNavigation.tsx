import Link from "next/link";
import {
  BarChart3,
  CreditCard,
  Flag,
  LayoutDashboard,
  Users,
  CalendarDays,
  MapPin,
  Settings,
  Wallet,
} from "lucide-react";

const links = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/sessions", label: "Meetings", icon: CalendarDays },
  { href: "/admin/locations", label: "Locations", icon: MapPin },
  { href: "/admin/reports", label: "Reports", icon: Flag },
  { href: "/admin/payments", label: "Payments", icon: CreditCard },
  { href: "/admin/payouts", label: "Payouts", icon: Wallet },
  { href: "/admin/settings", label: "Settings", icon: Settings },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
];

export default function AdminNavigation() {
  return (
    <nav
      className="flex flex-wrap gap-2 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm"
      aria-label="Admin navigation"
    >
      {links.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold text-zinc-700 hover:bg-[#e5f1ef] hover:text-[#174b51] focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
        >
          <Icon className="w-5 h-5" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
