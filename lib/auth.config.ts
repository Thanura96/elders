import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  providers: [], // Providers list is empty here; we'll add the Credentials provider in auth.ts
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id as string;
        token.role = (user as any).role;
        token.capabilities = (user as any).capabilities || [];
        token.topics = (user as any).topics || [];
        token.bio = (user as any).bio || "";
        token.accountStatus = (user as any).accountStatus || "ACTIVE";
      }
      if (trigger === "update" && session) {
        if (session.name) token.name = session.name;
        if (session.bio !== undefined) token.bio = session.bio;
        if (session.topics !== undefined) token.topics = session.topics;
        if (session.image !== undefined) token.image = session.image;
        if (session.capabilities !== undefined) token.capabilities = session.capabilities;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).capabilities = token.capabilities || [];
        (session.user as any).topics = token.topics;
        (session.user as any).bio = token.bio;
        (session.user as any).accountStatus = token.accountStatus;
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
