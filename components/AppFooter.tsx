import Link from "next/link";
import { HeartHandshake } from "lucide-react";
import { PRODUCT_NAME } from "@/constants/topics";

const links = [
  { label: "About", href: "/" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Safety", href: "/safety" },
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "Refund Policy", href: "/cancellations" },
  { label: "Safety guidance", href: "/safety" },
];

export default function AppFooter() {
  return (
    <footer className="mt-12 border-t border-stone-200 bg-stone-100/70">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:px-6 md:grid-cols-[1.2fr_2fr]">
        <div>
          <Link href="/" className="inline-flex items-center gap-2 text-lg font-extrabold text-[#174b51]">
            <HeartHandshake className="h-5 w-5" aria-hidden="true" />
            {PRODUCT_NAME}
          </Link>
          <p className="mt-3 max-w-sm text-sm leading-6 text-zinc-600">
            Connecting people through shared interests and meaningful real-world connections.
          </p>
        </div>
        <nav aria-label="Footer navigation" className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm font-semibold sm:grid-cols-3">
          {links.map((link) => (
            <Link key={link.label} href={link.href} className="rounded text-zinc-700 hover:text-[#174b51] focus:outline-none focus:ring-2 focus:ring-[#c66d3d]">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="border-t border-stone-200 px-5 py-4 text-center text-xs font-medium text-zinc-500">
        © {new Date().getFullYear()} {PRODUCT_NAME}. Meet thoughtfully, in public places.
      </div>
    </footer>
  );
}
