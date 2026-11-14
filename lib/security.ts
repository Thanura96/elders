import { createHash } from "crypto";
import { NextRequest } from "next/server";

export function sanitizePlainText(value: string, maxLength: number) {
  return value
    .normalize("NFKC")
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function hashIdentifier(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function getClientIdentifier(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  return hashIdentifier(ip);
}

function configuredAppOrigin() {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!configuredUrl) return null;

  try {
    return new URL(configuredUrl).origin;
  } catch {
    return null;
  }
}

export function hasSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return process.env.NODE_ENV !== "production";

  // Tunnels terminate HTTPS before proxying to localhost, so nextUrl can
  // legitimately describe the internal origin. Keep the usual same-origin
  // check and additionally allow only the canonical public app origin from
  // configuration; never trust an arbitrary forwarded Origin header.
  return origin === request.nextUrl.origin || origin === configuredAppOrigin();
}

export function csrfErrorResponse() {
  return Response.json({ error: "Request origin could not be verified." }, { status: 403 });
}
