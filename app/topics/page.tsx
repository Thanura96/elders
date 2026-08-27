import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { DEFAULT_TOPIC_NAMES } from "@/constants/topics";

export default async function TopicsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  let topics = await prisma.topic.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
  });

  if (topics.length === 0) {
    topics = DEFAULT_TOPIC_NAMES.map((name) => ({
      id: name,
      name,
      slug: name.toLowerCase(),
      description: null,
      icon: null,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
  }

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-5 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-col gap-3">
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#c66d3d]">Find a common interest</p>
        <h1 className="text-4xl font-extrabold tracking-tight text-zinc-900 sm:text-5xl">Topics</h1>
        <p className="text-lg leading-7 text-zinc-600">
          Explore interests and find people who share them.
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {topics.map((topic) => (
          <li key={topic.id}>
            <Link
              href={`/explore?topic=${encodeURIComponent(topic.name)}`}
              className="block rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition-colors hover:border-[#1d5c63] hover:bg-[#e5f1ef] focus:outline-none focus:ring-4 focus:ring-[#c66d3d]/30"
            >
              <h2 className="text-xl font-extrabold text-zinc-900">{topic.name}</h2>
              {topic.description && (
                <p className="mt-2 text-base leading-6 text-zinc-600">{topic.description}</p>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
