import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    id?: string;
    role?: "MEMBER" | "PROVIDER" | "ADMIN";
    capabilities?: string[];
    topics?: string[];
    bio?: string | null;
    accountStatus?: "ACTIVE" | "SUSPENDED" | "BANNED";
  }

  interface Session {
    user: {
      id: string;
      role: "MEMBER" | "PROVIDER" | "ADMIN";
      capabilities: string[];
      topics: string[];
      bio?: string | null;
      accountStatus: "ACTIVE" | "SUSPENDED" | "BANNED";
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: "MEMBER" | "PROVIDER" | "ADMIN";
    capabilities: string[];
    topics: string[];
    bio?: string | null;
    accountStatus?: "ACTIVE" | "SUSPENDED" | "BANNED";
  }
}
