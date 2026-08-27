/**
 * Seeds approved public meeting locations and default platform settings.
 * Safe to re-run (skips duplicates by name+city).
 *
 *   npx tsx scripts/seed-phase2.ts
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const LOCATIONS = [
  {
    name: "Colombo Public Library",
    address: "Sir Marcus Fernando Mawatha",
    city: "Colombo",
  },
  {
    name: "Independence Memorial Hall Gardens",
    address: "Independence Avenue",
    city: "Colombo",
  },
  {
    name: "British Council Library",
    address: "49 Alfred House Gardens",
    city: "Colombo",
  },
  {
    name: "Community Cafe — Town Hall",
    address: "Near Town Hall",
    city: "Kandy",
  },
];

async function main() {
  await prisma.platformSettings.upsert({
    where: { key: "default" },
    create: {
      key: "default",
      platformFeeBps: Number(process.env.PLATFORM_FEE_BPS ?? "2000"),
      fullRefundHours: Number(process.env.FULL_REFUND_HOURS ?? "24"),
      lateCancelRefundPercent: Number(process.env.LATE_CANCEL_REFUND_PERCENT ?? "50"),
      currency: (process.env.BOOKING_CURRENCY ?? "usd").toLowerCase(),
    },
    update: {},
  });
  console.log("Platform settings ensured.");

  for (const loc of LOCATIONS) {
    const existing = await prisma.meetingLocation.findFirst({
      where: { name: loc.name, city: loc.city },
    });
    if (existing) {
      console.log(`Skip location: ${loc.name}`);
      continue;
    }
    await prisma.meetingLocation.create({
      data: { ...loc, active: true, approved: true },
    });
    console.log(`Created location: ${loc.name}`);
  }

  // Backfill dual-review fields on legacy reviews
  const all = await prisma.review.findMany();
  let fixed = 0;
  for (const review of all) {
    if (!review.reviewerId || !review.revieweeId) {
      await prisma.review.update({
        where: { id: review.id },
        data: {
          reviewerId: review.reviewerId || review.memberId,
          revieweeId: review.revieweeId || review.providerId,
        },
      });
      fixed += 1;
    }
  }
  console.log(`Backfilled ${fixed} of ${all.length} reviews.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
