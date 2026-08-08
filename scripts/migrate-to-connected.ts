/**
 * Safely migrates Elders Connect data → Connected.
 * Preserves users, IDs, emails, profiles, and relationships.
 *
 * Usage: npx tsx scripts/migrate-to-connected.ts
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const TOPIC_SEED = [
  { name: "History", slug: "history", description: "Discuss historical events and stories" },
  { name: "Gardening", slug: "gardening", description: "Share gardening tips and plant love" },
  { name: "Music", slug: "music", description: "Talk about music and instruments" },
  { name: "Books", slug: "books", description: "Book clubs and reading discussions" },
  { name: "Travel", slug: "travel", description: "Places, journeys, and travel stories" },
  { name: "Nature", slug: "nature", description: "Outdoors, wildlife, and nature walks" },
  { name: "Photography", slug: "photography", description: "Cameras, composition, and photo walks" },
  { name: "Art", slug: "art", description: "Visual arts and creative expression" },
  { name: "Languages", slug: "languages", description: "Language practice and culture" },
  { name: "Culture", slug: "culture", description: "Cultural traditions and discussions" },
  { name: "Technology", slug: "technology", description: "Gadgets, software, and digital skills" },
  { name: "Chess", slug: "chess", description: "Chess partners and strategy" },
  { name: "Cooking", slug: "cooking", description: "Recipes and kitchen tips" },
  { name: "Sports", slug: "sports", description: "Sports talk and activity partners" },
  { name: "Education", slug: "education", description: "Learning and mentoring" },
  { name: "Crafts", slug: "crafts", description: "Handmade crafts and hobbies" },
  { name: "Religion", slug: "religion", description: "Faith and spiritual conversation" },
  { name: "Science", slug: "science", description: "Science topics and curiosity" },
];

async function main() {
  console.log("1) Roles: ELDER→MEMBER, EXPERT→PROVIDER...");
  await prisma.$runCommandRaw({
    update: "User",
    updates: [
      {
        q: { role: "ELDER" },
        u: { $set: { role: "MEMBER", capabilities: ["MEMBER"] } },
        multi: true,
      },
      {
        q: { role: "EXPERT" },
        u: { $set: { role: "PROVIDER", capabilities: ["PROVIDER"] } },
        multi: true,
      },
      {
        q: { role: "MEMBER", $or: [{ capabilities: { $exists: false } }, { capabilities: [] }] },
        u: { $set: { capabilities: ["MEMBER"] } },
        multi: true,
      },
      {
        q: { role: "PROVIDER", $or: [{ capabilities: { $exists: false } }, { capabilities: [] }] },
        u: { $set: { capabilities: ["PROVIDER"] } },
        multi: true,
      },
      {
        q: { role: "ADMIN" },
        u: { $set: { capabilities: ["MEMBER", "PROVIDER"] } },
        multi: true,
      },
    ],
  });

  console.log("2) Default languages array...");
  await prisma.$runCommandRaw({
    update: "User",
    updates: [
      {
        q: { languages: { $exists: false } },
        u: { $set: { languages: [] } },
        multi: true,
      },
    ],
  });

  console.log("3) Session types → MEETING...");
  await prisma.$runCommandRaw({
    update: "Session",
    updates: [
      {
        q: { type: { $in: ["VIDEO", "AUDIO", "CHAT"] } },
        u: { $set: { type: "MEETING" } },
        multi: true,
      },
    ],
  });

  console.log("4) Seed Topic collection...");
  for (const topic of TOPIC_SEED) {
    const existing = await prisma.topic.findUnique({ where: { slug: topic.slug } });
    if (!existing) {
      await prisma.topic.create({
        data: { ...topic, active: true },
      });
    }
  }

  console.log("Done. Users and relationships preserved.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
