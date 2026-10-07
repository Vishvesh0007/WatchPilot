import { cache } from "./cache";

interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}

export async function rateLimit(
  identifier: string,
  limit: number = 60,
  windowSeconds: number = 60
): Promise<RateLimitResult> {
  const key = `ratelimit:${identifier}`;
  const now = Math.floor(Date.now() / 1000);
  const reset = now + windowSeconds;

  const current = (await cache.get<number>(key)) || 0;

  if (current >= limit) {
    return {
      success: false,
      limit,
      remaining: 0,
      reset,
    };
  }

  const nextCount = current + 1;
  await cache.set(key, nextCount, windowSeconds);

  return {
    success: true,
    limit,
    remaining: limit - nextCount,
    reset,
  };
}
