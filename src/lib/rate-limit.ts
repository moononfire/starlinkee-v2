import type { NextRequest } from "next/server";

interface Bucket {
  count: number;
  resetAt: number;
}

// Best-effort in-process fixed-window limiter. State is per server instance,
// so treat limits as a ceiling against abuse, not an exact quota.
const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

function sweep(now: number) {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/** Returns true when the call is allowed, false when the limit is exceeded. */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS) sweep(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= limit) return false;
  bucket.count += 1;
  return true;
}

/** Test helper — clears all limiter state. */
export function resetRateLimits(): void {
  buckets.clear();
}

/**
 * Client IP from platform-set headers. Vercel sets x-vercel-forwarded-for / x-real-ip itself; on
 * Cloudflare a client can forge those, so only cf-connecting-ip is trusted there.
 */
export function ipFromHeaders(headers: Pick<Headers, "get">): string {
  if (process.env.BEHIND_CLOUDFLARE) return headers.get("cf-connecting-ip")?.trim() || "unknown";
  const forwarded = headers.get("x-vercel-forwarded-for") ?? headers.get("x-real-ip") ?? headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

export function clientIp(request: NextRequest): string {
  return ipFromHeaders(request.headers);
}
