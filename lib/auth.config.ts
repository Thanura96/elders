import type { NextAuthConfig } from "next-auth";
import type { AccountStatus, Role } from "@prisma/client";

type JwtUserFields = {
  id?: string;
  role?: Role;
  capabilities?: string[];
  topics?: string[];
  bio?: string | null;
  accountStatus?: AccountStatus;
};

export const authConfig = {
  providers: [],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        const u = user as JwtUserFields;
        token.id = u.id as string;
        token.role = u.role;
        token.capabilities = u.capabilities || [];
        token.topics = u.topics || [];
        token.bio = u.bio || "";
        token.accountStatus = u.accountStatus || "ACTIVE";
      }
      if (trigger === "update" && session) {
        const s = session as {
          name?: string;
          bio?: string;
          topics?: string[];
          image?: string;
          capabilities?: string[];
        };
        if (s.name) token.name = s.name;
        if (s.bio !== undefined) token.bio = s.bio;
        if (s.topics !== undefined) token.topics = s.topics;
        if (s.image !== undefined) token.image = s.image;
        if (s.capabilities !== undefined) token.capabilities = s.capabilities;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as Role;
        session.user.capabilities = (token.capabilities as string[]) || [];
        session.user.topics = token.topics as string[];
        session.user.bio = token.bio as string;
        session.user.accountStatus = token.accountStatus as AccountStatus;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    newUser: "/signup",
  },
  session: {
    strategy: "jwt",
  },
  secret: process.env.AUTH_SECRET,
} satisfies NextAuthConfig;

export default authConfig;
