type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/**
 * Lightweight process-local protection for sensitive routes. In production,
 * apply a shared gateway/WAF limit as documented in DEPLOYMENT.md so limits
 * remain effective across multiple Vercel or Docker instances.
 */
export function checkRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (current.count >= limit) {
    return { allowed: false, retryAfterSeconds: Math.ceil((current.resetAt - now) / 1000) };
  }
  current.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function rateLimitHeaders(retryAfterSeconds: number): Record<string, string> {
  return retryAfterSeconds > 0 ? { "Retry-After": String(retryAfterSeconds) } : {};
}
