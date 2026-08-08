import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { AccountStatus, Role } from "@prisma/client";

export class AccessError extends Error {
  constructor(message: string, public readonly status = 403) {
    super(message);
  }
}

export type ActiveUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  accountStatus: AccountStatus;
};

export async function requireActiveUser(allowedRoles?: Role[]): Promise<ActiveUser> {
  const session = await auth();
  if (!session?.user?.id) throw new AccessError("You must be signed in.", 401);

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, role: true, accountStatus: true },
  });
  if (!user) throw new AccessError("Your account could not be found.", 401);
  if (user.accountStatus !== "ACTIVE") {
    throw new AccessError(
      user.accountStatus === "BANNED"
        ? "This account is no longer available."
        : "This account is temporarily suspended.",
      403
    );
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new AccessError("You do not have permission to do that.", 403);
  }
  return user;
}

export async function requireAdmin() {
  return requireActiveUser(["ADMIN"]);
}
