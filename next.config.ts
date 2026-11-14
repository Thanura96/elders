import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
const configuredAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();

function configuredAppHost() {
  if (!configuredAppUrl) return undefined;
  try {
    return new URL(configuredAppUrl).host;
  } catch {
    console.warn("NEXT_PUBLIC_APP_URL is not a valid URL; tunnel origins will not be allowed.");
    return undefined;
  }
}

// A tunnel terminates HTTPS before forwarding to the local Next.js server. In
// development, explicitly trust only the configured app hostname so HMR and
// Server Actions retain their origin protections.
const trustedAppHost = configuredAppHost();
const trustedAppOrigins = trustedAppHost ? [trustedAppHost] : [];

// React needs 'unsafe-eval' in development for debugging (call stacks, etc.).
// Production stays stricter and does not allow eval().
const scriptSrc = ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])].join(" ");

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self' https://sandbox.payhere.lk https://www.payhere.lk",
  "img-src 'self' data: https:",
  `script-src ${scriptSrc}`,
  "style-src 'self' 'unsafe-inline'",
  "connect-src 'self' https: wss:",
  "frame-src 'self'",
  "media-src 'self' blob:",
].join("; ");

const nextConfig: NextConfig = {
  allowedDevOrigins: trustedAppOrigins,
  experimental: {
    serverActions: {
      allowedOrigins: trustedAppOrigins,
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 86_400,
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
