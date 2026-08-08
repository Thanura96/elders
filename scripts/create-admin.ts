import { prisma } from "../lib/prisma";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error("Usage: npm run admin:grant -- admin@example.com");
  process.exit(1);
}

const user = await prisma.user.update({
  where: { email },
  data: { role: "ADMIN", accountStatus: "ACTIVE", suspendedAt: null, bannedAt: null },
});
console.log(`Granted administrator access to ${user.email}.`);
await prisma.$disconnect();
