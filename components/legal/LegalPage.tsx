import Link from "next/link";
import type { ReactNode } from "react";
import Button from "@/components/ui/button";

export default function LegalPage({ eyebrow, title, intro, children }: { eyebrow: string; title: string; intro: string; children: ReactNode }) {
  return <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-7 px-5 py-10 sm:px-6 sm:py-14"><header><p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">{eyebrow}</p><h1 className="mt-2 text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl">{title}</h1><p className="mt-4 max-w-2xl text-lg leading-7 text-zinc-600">{intro}</p></header><article className="space-y-7 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">{children}</article><div className="flex flex-wrap gap-3"><Button href="/explore" variant="outline">Discover people</Button><Link href="/safety" className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-[#174b51] underline underline-offset-4">Safety guidance</Link></div></main>;
}
