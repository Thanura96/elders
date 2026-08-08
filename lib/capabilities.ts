export type Capability = "MEMBER" | "PROVIDER";

export type RoleLike = {
  role?: string | null;
  capabilities?: string[] | null;
};

export function getCapabilities(user: RoleLike): Capability[] {
  if (user.capabilities?.length) {
    return user.capabilities.filter(
      (c): c is Capability => c === "MEMBER" || c === "PROVIDER"
    );
  }
  if (user.role === "PROVIDER") return ["PROVIDER"];
  if (user.role === "MEMBER") return ["MEMBER"];
  if (user.role === "ADMIN") return ["MEMBER", "PROVIDER"];
  return [];
}

export function hasCapability(user: RoleLike, capability: Capability): boolean {
  if (user.role === "ADMIN") return true;
  return getCapabilities(user).includes(capability);
}

export function isProvider(user: RoleLike): boolean {
  return user.role === "PROVIDER" || hasCapability(user, "PROVIDER");
}

export function isMember(user: RoleLike): boolean {
  return user.role === "MEMBER" || hasCapability(user, "MEMBER") || user.role === "ADMIN";
}

export function roleLabel(role?: string | null): string {
  switch (role) {
    case "PROVIDER":
      return "Provider";
    case "MEMBER":
      return "Member";
    case "ADMIN":
      return "Admin";
    default:
      return "Member";
  }
}

export function capabilitiesFromSignup(wantsMember: boolean, wantsProvider: boolean): {
  role: "MEMBER" | "PROVIDER";
  capabilities: Capability[];
} {
  const capabilities: Capability[] = [];
  if (wantsMember) capabilities.push("MEMBER");
  if (wantsProvider) capabilities.push("PROVIDER");
  if (capabilities.length === 0) capabilities.push("MEMBER");
  const role = wantsProvider ? "PROVIDER" : "MEMBER";
  return { role, capabilities };
}
