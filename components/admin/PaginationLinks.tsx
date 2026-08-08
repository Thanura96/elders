import Link from "next/link";

export default function PaginationLinks({ basePath, page, pages, query = "" }: { basePath: string; page: number; pages: number; query?: string }) {
  const makeHref = (next: number) => `${basePath}?page=${next}${query ? `&${query}` : ""}`;
  return <nav className="flex items-center justify-between gap-4 pt-2" aria-label="Pagination"><span className="text-lg font-bold text-zinc-600 dark:text-zinc-400">Page {page} of {pages}</span><div className="flex gap-3">{page > 1 && <Link href={makeHref(page - 1)} className="rounded-xl border-2 border-blue-800 px-4 py-2 text-lg font-extrabold text-blue-800 dark:text-blue-200 focus:outline-none focus:ring-4 focus:ring-amber-500/80">Previous</Link>}{page < pages && <Link href={makeHref(page + 1)} className="rounded-xl bg-blue-700 px-4 py-2 text-lg font-extrabold text-white focus:outline-none focus:ring-4 focus:ring-amber-500/80">Next</Link>}</div></nav>;
}
