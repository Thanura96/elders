import { prisma } from "@/lib/prisma";

export async function isEitherBlocked(userA: string, userB: string): Promise<boolean> {
  const hit = await prisma.userBlock.findFirst({
    where: {
      OR: [
        { blockerId: userA, blockedId: userB },
        { blockerId: userB, blockedId: userA },
      ],
    },
    select: { id: true },
  });
  return Boolean(hit);
}

export async function listBlockedIds(blockerId: string): Promise<string[]> {
  const rows = await prisma.userBlock.findMany({
    where: { blockerId },
    select: { blockedId: true },
  });
  return rows.map((r) => r.blockedId);
}

export async function listBlockedByIds(blockedId: string): Promise<string[]> {
  const rows = await prisma.userBlock.findMany({
    where: { blockedId },
    select: { blockerId: true },
  });
  return rows.map((r) => r.blockerId);
}

/** Users that should be excluded from discovery/booking for `viewerId`. */
export async function getDiscoveryExclusionIds(viewerId: string): Promise<string[]> {
  const [blocked, blockedBy] = await Promise.all([
    listBlockedIds(viewerId),
    listBlockedByIds(viewerId),
  ]);
  return Array.from(new Set([...blocked, ...blockedBy]));
}
