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
    <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl sm:text-5xl font-black text-blue-900">Topics</h1>
        <p className="text-xl font-bold text-zinc-600">
          Explore interests and find people who share them.
        </p>
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {topics.map((topic) => (
          <li key={topic.id}>
            <Link
              href={`/explore?topic=${encodeURIComponent(topic.name)}`}
              className="block p-6 rounded-2xl border-3 border-zinc-300 bg-white hover:border-blue-700 focus:outline-none focus:ring-4 focus:ring-amber-500/80"
            >
              <h2 className="text-2xl font-black text-zinc-950">{topic.name}</h2>
              {topic.description && (
                <p className="text-base font-semibold text-zinc-600 mt-2">{topic.description}</p>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
