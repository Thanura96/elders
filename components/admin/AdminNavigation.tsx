import Link from "next/link";
import { BarChart3, CreditCard, Flag, LayoutDashboard, Users, CalendarDays } from "lucide-react";

const links = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/sessions", label: "Meetings", icon: CalendarDays },
  { href: "/admin/reports", label: "Reports", icon: Flag },
  { href: "/admin/payments", label: "Payments", icon: CreditCard },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
];

export default function AdminNavigation() {
  return (
    <nav className="flex flex-wrap gap-2 border-y-2 border-blue-200 dark:border-zinc-700 py-4" aria-label="Admin navigation">
      {links.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} className="inline-flex items-center gap-2 rounded-xl px-4 py-3 text-lg font-extrabold text-blue-900 dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-950 focus:outline-none focus:ring-4 focus:ring-amber-500/80">
          <Icon className="w-5 h-5" aria-hidden="true" />{label}
        </Link>
      ))}
    </nav>
  );
}
