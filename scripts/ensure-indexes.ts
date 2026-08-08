/**
 * Ensures MongoDB indexes that Prisma cannot express (partial unique indexes).
 *
 * stripeAccountId must be unique when present, but many users (members) have no
 * Stripe Connect account. A normal unique index treats null as a value and only
 * allows one such user — breaking signup. A partial unique index fixes this.
 *
 * Run after `npx prisma db push`:
 *   npm run db:indexes
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const INDEX_NAME = "User_stripeAccountId_partial_key";
const LEGACY_INDEX_NAME = "User_stripeAccountId_key";

async function dropIndexIfExists(name: string) {
  try {
    await prisma.$runCommandRaw({
      dropIndexes: "User",
      index: name,
    });
    console.log(`Dropped index: ${name}`);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    // IndexMissing / code 27 — already gone
    if (message.includes("index not found") || message.includes("IndexNotFound") || message.includes("27")) {
      console.log(`Index not present (ok): ${name}`);
      return;
    }
    throw error;
  }
}

async function main() {
  await dropIndexIfExists(LEGACY_INDEX_NAME);
  await dropIndexIfExists(INDEX_NAME);

  await prisma.$runCommandRaw({
    createIndexes: "User",
    indexes: [
      {
        key: { stripeAccountId: 1 },
        name: INDEX_NAME,
        unique: true,
        partialFilterExpression: { stripeAccountId: { $type: "string" } },
      },
    ],
  });

  console.log(
    `Created partial unique index: ${INDEX_NAME} (unique only when stripeAccountId is a string)`
  );
}

main()
  .catch((error) => {
    console.error("Failed to ensure indexes:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
