/**
 * Ensures MongoDB partial unique indexes that Prisma cannot declare.
 *
 * A normal Mongo unique index indexes both null and missing fields as the same
 * value. These fields are optional on historical documents, so `String?
 * @unique` is unsafe: it prevents more than one legacy document without a
 * value. These indexes constrain only actual string values instead.
 *
 * Run after `npx prisma db push`:
 *   npm run db:indexes
 *
 * This script never modifies documents or collections. It first verifies that
 * existing string values are unique. It only drops explicitly named, legacy
 * Prisma indexes after the replacement partial index is present.
 */
import { loadEnvConfig } from "@next/env";
import { MongoClient, type Document } from "mongodb";

loadEnvConfig(process.cwd());

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to create MongoDB indexes.");
}

const client = new MongoClient(databaseUrl);

type IndexDefinition = {
  collection: string;
  field: string;
  name: string;
  legacyName: string;
};

type MongoIndex = {
  name?: string;
  key?: Record<string, unknown>;
  unique?: boolean;
  partialFilterExpression?: Record<string, unknown>;
};

const PARTIAL_UNIQUE_INDEXES: IndexDefinition[] = [
  {
    collection: "User",
    field: "stripeAccountId",
    name: "User_stripeAccountId_partial_key",
    legacyName: "User_stripeAccountId_key",
  },
  {
    collection: "Session",
    field: "stripePaymentIntentId",
    name: "Session_stripePaymentIntentId_partial_key",
    legacyName: "Session_stripePaymentIntentId_key",
  },
  {
    collection: "Session",
    field: "paymentOrderId",
    name: "Session_paymentOrderId_partial_key",
    legacyName: "Session_paymentOrderId_key",
  },
  {
    collection: "PaymentTransaction",
    field: "gatewayEventId",
    name: "PaymentTransaction_gatewayEventId_partial_key",
    legacyName: "PaymentTransaction_gatewayEventId_key",
  },
  {
    collection: "PaymentTransaction",
    field: "stripeEventId",
    name: "PaymentTransaction_stripeEventId_partial_key",
    legacyName: "PaymentTransaction_stripeEventId_key",
  },
];

const REQUIRED_PRISMA_UNIQUE_INDEXES: IndexDefinition[] = [
  {
    collection: "ProviderPayout",
    field: "bookingId",
    name: "ProviderPayout_bookingId_key",
    legacyName: "",
  },
];

function hasExpectedPartialFilter(index: MongoIndex, field: string) {
  const filter = index.partialFilterExpression?.[field];
  return (
    typeof filter === "object" &&
    filter !== null &&
    "$type" in filter &&
    (filter as { $type?: unknown }).$type === "string"
  );
}

function hasSingleFieldKey(index: MongoIndex, field: string) {
  return index.key?.[field] === 1 && Object.keys(index.key).length === 1;
}

function collection(name: string) {
  return client.db().collection<Document>(name);
}

async function listIndexes(collectionName: string): Promise<MongoIndex[]> {
  return (await collection(collectionName).listIndexes().toArray()) as MongoIndex[];
}

async function assertNoDuplicateStrings(definition: IndexDefinition) {
  const duplicates = await collection(definition.collection)
    .aggregate<{ _id: string; count: number }>([
      { $match: { [definition.field]: { $type: "string" } } },
      { $group: { _id: `$${definition.field}`, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $limit: 10 },
    ])
    .toArray();
  if (duplicates.length) {
    throw new Error(
      `${definition.collection}.${definition.field} has duplicate string values; refusing to alter indexes. ` +
        `Resolve those values manually before retrying. Samples: ${JSON.stringify(duplicates)}`
    );
  }
}

async function createPartialIndex(definition: IndexDefinition) {
  await collection(definition.collection).createIndex(
    { [definition.field]: 1 },
    {
      name: definition.name,
      unique: true,
      partialFilterExpression: { [definition.field]: { $type: "string" } },
    }
  );
  console.log(`Created partial unique index: ${definition.name}`);
}

async function ensurePartialUniqueIndex(definition: IndexDefinition) {
  const indexes = await listIndexes(definition.collection);
  const current = indexes.find((index) => index.name === definition.name);
  if (current) {
    if (current.unique && hasSingleFieldKey(current, definition.field) && hasExpectedPartialFilter(current, definition.field)) {
      console.log(`Partial unique index already present: ${definition.name}`);
    } else {
      throw new Error(
        `Index ${definition.name} exists but is not the expected partial unique index; refusing to replace it automatically.`
      );
    }
  } else {
    // Create before removing the legacy index, preserving uniqueness throughout
    // on MongoDB versions that allow the two index definitions to coexist.
    await createPartialIndex(definition);
  }

  const legacy = indexes.find((index) => index.name === definition.legacyName);
  if (!legacy) return;
  if (!legacy.unique || !hasSingleFieldKey(legacy, definition.field) || legacy.partialFilterExpression) {
    throw new Error(
      `Index ${definition.legacyName} does not match the expected legacy unique index; refusing to drop it automatically.`
    );
  }

  await collection(definition.collection).dropIndex(definition.legacyName);
  console.log(`Dropped replaced legacy index: ${definition.legacyName}`);
}

async function verifyIndexes() {
  for (const definition of PARTIAL_UNIQUE_INDEXES) {
    const index = (await listIndexes(definition.collection)).find(
      (candidate) => candidate.name === definition.name
    );
    if (
      !index ||
      !index.unique ||
      !hasSingleFieldKey(index, definition.field) ||
      !hasExpectedPartialFilter(index, definition.field)
    ) {
      throw new Error(`Expected partial unique index is missing: ${definition.name}`);
    }
    console.log(`Verified partial unique index: ${definition.name}`);
  }

  for (const definition of REQUIRED_PRISMA_UNIQUE_INDEXES) {
    const index = (await listIndexes(definition.collection)).find(
      (candidate) => candidate.name === definition.name
    );
    if (!index || !index.unique || !hasSingleFieldKey(index, definition.field) || index.partialFilterExpression) {
      throw new Error(`Expected required unique index is missing: ${definition.name}`);
    }
    console.log(`Verified required unique index: ${definition.name}`);
  }
}

async function main() {
  await client.connect();
  // Perform all data-only checks before making any index changes.
  for (const definition of PARTIAL_UNIQUE_INDEXES) {
    await assertNoDuplicateStrings(definition);
  }

  for (const definition of PARTIAL_UNIQUE_INDEXES) {
    await ensurePartialUniqueIndex(definition);
  }

  await verifyIndexes();
}

main()
  .catch((error) => {
    console.error("Failed to ensure indexes:", error);
    process.exit(1);
  })
  .finally(async () => {
    await client.close();
  });
