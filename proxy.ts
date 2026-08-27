import NextAuth from "next-auth";
import authConfig from "./lib/auth.config";
import { NextResponse } from "next/server";

const { auth } = NextAuth(authConfig);

export const proxy = auth((req) => {
  const isLoggedIn = !!req.auth;
  const { nextUrl } = req;
  const isAuthRoute = ["/login", "/signup"].includes(nextUrl.pathname);
  const isOnboardingRoute = nextUrl.pathname === "/onboarding";
  const isAdminRoute = nextUrl.pathname.startsWith("/admin");
  const isProtectedRoute = [
    "/explore",
    "/discover",
    "/dashboard",
    "/notifications",
    "/bookings",
    "/payments",
    "/schedule",
    "/meetings",
    "/admin",
    "/people",
    "/topics",
  ].some((path) => nextUrl.pathname.startsWith(path));

  if (isLoggedIn && isAuthRoute) {
    const user = req.auth?.user as { bio?: string | null; topics?: string[] };
    const isProfileIncomplete = !user?.bio || !user?.topics || user.topics.length === 0;
    return NextResponse.redirect(new URL(isProfileIncomplete ? "/onboarding" : "/explore", nextUrl));
  }

  if (!isLoggedIn && (isProtectedRoute || isOnboardingRoute)) {
    const callbackUrl = `${nextUrl.pathname}${nextUrl.search}`;
    return NextResponse.redirect(
      new URL(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`, nextUrl)
    );
  }

  const user = req.auth?.user as
    | { role?: string; accountStatus?: string; bio?: string | null; topics?: string[] }
    | undefined;
  if (isLoggedIn && isAdminRoute && user?.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/dashboard", nextUrl));
  }
  if (isLoggedIn && user?.accountStatus && user.accountStatus !== "ACTIVE") {
    return NextResponse.redirect(new URL("/login?account=unavailable", nextUrl));
  }
  if (isLoggedIn && isProtectedRoute) {
    const isProfileIncomplete = !user?.bio || !user?.topics || user.topics.length === 0;
    if (isProfileIncomplete && !isOnboardingRoute) {
      return NextResponse.redirect(new URL("/onboarding", nextUrl));
    }
  }
  return NextResponse.next();
});

export default proxy;

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
