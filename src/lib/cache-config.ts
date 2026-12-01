/**
 * Centralized Cache TTL and Namespace Configuration.
 * All durations are in seconds.
 */
export const CACHE_VERSION = "v1";
export const CACHE_PREFIX = `wp:${CACHE_VERSION}:`;

export const CACHE_TTLS = {
  HOMEPAGE: 5 * 60, // 5 minutes
  TRENDING: 10 * 60, // 10 minutes
  CATALOG: 10 * 60, // 10 minutes
  DETAILS: 20 * 60, // 20 minutes
  TAXONOMY: 60 * 60, // 1 hour
  SEARCH: 2 * 60, // 2 minutes
  SUGGEST: 5 * 60, // 5 minutes
  SIMILAR: 15 * 60, // 15 minutes
  RECOMMENDATIONS: 5 * 60, // 5 minutes
  AVAILABILITY: 12 * 60, // 12 minutes
  EXTERNAL_METADATA: 12 * 60 * 60, // 12 hours
  EXTERNAL_SEARCH: 60 * 60, // 1 hour
} as const;

/**
 * Adds a small +/- jitter (default 10%) to TTLs to prevent synchronized
 * cache expiration storms on popular keys.
 */
export function withJitter(ttlSeconds: number, jitterRatio = 0.1): number {
  if (ttlSeconds <= 10 || jitterRatio <= 0) return ttlSeconds;
  const maxDelta = Math.max(1, Math.floor(ttlSeconds * jitterRatio));
  const delta = Math.floor(Math.random() * (maxDelta * 2 + 1)) - maxDelta;
  return Math.max(1, ttlSeconds + delta);
}

/**
 * Produces a deterministic, sorted JSON key fragment for filter objects.
 */
export function stableKeyParams(params: Record<string, unknown>): string {
  const entries = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(Object.fromEntries(entries));
}
