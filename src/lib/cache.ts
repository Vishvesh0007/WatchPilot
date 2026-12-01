import Redis from "ioredis";
import { env } from "./env";
import { logger } from "./logger";
import { metrics } from "./metrics";
import { CACHE_PREFIX, withJitter } from "./cache-config";

interface MemoryEntry {
  value: string;
  expiresAt: number | null;
}

interface NamespaceCounter {
  hits: number;
  misses: number;
}

export interface CacheDiagnostics {
  provider: "redis" | "memory";
  redisConnected: boolean;
  circuitOpen: boolean;
  hits: number;
  misses: number;
  hitRatio: number;
  errors: number;
  invalidations: number;
  avgReadLatencyMs: number;
  memoryKeys: number;
  namespaces: Record<string, NamespaceCounter>;
}

const REDIS_COMMAND_TIMEOUT_MS = 500;
const REDIS_CONNECT_TIMEOUT_MS = 1000;
const REDIS_CIRCUIT_COOLDOWN_MS = 30_000;
const MAX_MEMORY_ENTRIES = 1000;

export class CacheService {
  private redis: Redis | null = null;
  private memoryStore: Map<string, MemoryEntry> = new Map();
  private inFlight: Map<string, Promise<unknown>> = new Map();
  private isRedisConnected = false;
  private circuitOpenUntil = 0;

  private stats = {
    hits: 0,
    misses: 0,
    errors: 0,
    invalidations: 0,
    readCount: 0,
    totalReadLatencyMs: 0,
    namespaces: new Map<string, NamespaceCounter>(),
  };

  constructor(customRedisClient?: Redis | null) {
    if (customRedisClient !== undefined) {
      this.redis = customRedisClient;
      this.isRedisConnected = Boolean(customRedisClient);
      return;
    }

    if (process.env.NODE_ENV !== "test") {
      try {
        this.redis = new Redis(env.REDIS_URL, {
          lazyConnect: true,
          maxRetriesPerRequest: 1,
          connectTimeout: REDIS_CONNECT_TIMEOUT_MS,
          commandTimeout: REDIS_COMMAND_TIMEOUT_MS,
          enableOfflineQueue: false,
          retryStrategy(times) {
            if (times > 2) return null;
            return Math.min(times * 100, 1000);
          },
        });

        this.redis.on("connect", () => {
          this.isRedisConnected = true;
          this.circuitOpenUntil = 0;
          logger.info("Redis cache connected successfully");
        });

        this.redis.on("error", (err) => {
          this.markRedisFailure(err?.message || "Redis connection error");
        });

        this.redis.connect().catch(() => {
          this.isRedisConnected = false;
        });
      } catch (err) {
        logger.warn("Redis initialization failed, fallback to memory store", {}, err);
        this.redis = null;
      }
    }
  }

  private normalizeKey(key: string): string {
    return key.startsWith(CACHE_PREFIX) ? key : `${CACHE_PREFIX}${key}`;
  }

  private getNamespace(key: string): string {
    const clean = key.startsWith(CACHE_PREFIX) ? key.slice(CACHE_PREFIX.length) : key;
    const colonIdx = clean.indexOf(":");
    return colonIdx > 0 ? clean.slice(0, colonIdx) : clean;
  }

  private recordAccess(key: string, hit: boolean, durationMs: number) {
    if (hit) {
      this.stats.hits += 1;
    } else {
      this.stats.misses += 1;
    }
    this.stats.readCount += 1;
    this.stats.totalReadLatencyMs += durationMs;

    const ns = this.getNamespace(key);
    const entry = this.stats.namespaces.get(ns) ?? { hits: 0, misses: 0 };
    if (hit) entry.hits += 1;
    else entry.misses += 1;
    this.stats.namespaces.set(ns, entry);

    metrics.recordCache(hit);
  }

  private markRedisFailure(reason: string) {
    const wasConnected = this.isRedisConnected;
    this.isRedisConnected = false;
    this.stats.errors += 1;
    this.circuitOpenUntil = Date.now() + REDIS_CIRCUIT_COOLDOWN_MS;
    if (wasConnected || Date.now() >= this.circuitOpenUntil - REDIS_CIRCUIT_COOLDOWN_MS) {
      logger.warn("Redis unavailable, using memory cache fallback", { error: reason });
    }
  }

  private canUseRedis(): boolean {
    return Boolean(this.redis && this.isRedisConnected && Date.now() >= this.circuitOpenUntil);
  }

  private setMemory(namespacedKey: string, serialized: string, ttlSeconds?: number) {
    if (this.memoryStore.size >= MAX_MEMORY_ENTRIES && !this.memoryStore.has(namespacedKey)) {
      const oldestKey = this.memoryStore.keys().next().value;
      if (oldestKey) this.memoryStore.delete(oldestKey);
    }
    const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
    this.memoryStore.set(namespacedKey, { value: serialized, expiresAt });
  }

  async get<T>(key: string): Promise<T | null> {
    const start = performance.now();
    const fullKey = this.normalizeKey(key);

    if (this.canUseRedis() && this.redis) {
      try {
        const data = await this.redis.get(fullKey);
        if (data !== null) {
          const parsed = JSON.parse(data) as T;
          this.recordAccess(fullKey, true, performance.now() - start);
          return parsed;
        }
      } catch (err) {
        this.markRedisFailure(err instanceof Error ? err.message : "Redis get failed");
      }
    }

    const item = this.memoryStore.get(fullKey);
    if (!item) {
      this.recordAccess(fullKey, false, performance.now() - start);
      return null;
    }

    if (item.expiresAt && Date.now() > item.expiresAt) {
      this.memoryStore.delete(fullKey);
      this.recordAccess(fullKey, false, performance.now() - start);
      return null;
    }

    try {
      const parsed = JSON.parse(item.value) as T;
      this.recordAccess(fullKey, true, performance.now() - start);
      return parsed;
    } catch {
      this.memoryStore.delete(fullKey);
      this.recordAccess(fullKey, false, performance.now() - start);
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds?: number, applyJitter = false): Promise<void> {
    if (value === undefined) return;
    const fullKey = this.normalizeKey(key);
    const effectiveTtl =
      ttlSeconds && applyJitter ? withJitter(ttlSeconds) : ttlSeconds;
    const serialized = JSON.stringify(value);

    // Always keep memory fallback warm for fast local reads & resilience
    this.setMemory(fullKey, serialized, effectiveTtl);

    if (this.canUseRedis() && this.redis) {
      try {
        if (effectiveTtl && effectiveTtl > 0) {
          await this.redis.setex(fullKey, effectiveTtl, serialized);
        } else {
          await this.redis.set(fullKey, serialized);
        }
      } catch (err) {
        this.markRedisFailure(err instanceof Error ? err.message : "Redis set failed");
      }
    }
  }

  async del(key: string): Promise<void> {
    const fullKey = this.normalizeKey(key);
    this.stats.invalidations += 1;
    this.memoryStore.delete(fullKey);

    if (this.canUseRedis() && this.redis) {
      try {
        await this.redis.del(fullKey);
      } catch (err) {
        this.markRedisFailure(err instanceof Error ? err.message : "Redis del failed");
      }
    }
  }

  async delPattern(pattern: string): Promise<number> {
    const fullPattern = this.normalizeKey(pattern);
    const regexStr =
      "^" +
      fullPattern
        .replace(/[.+^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, ".*")
        .replace(/\?/g, ".") +
      "$";
    const matcher = new RegExp(regexStr);

    let removed = 0;
    for (const memKey of Array.from(this.memoryStore.keys())) {
      if (matcher.test(memKey)) {
        this.memoryStore.delete(memKey);
        removed += 1;
      }
    }

    if (this.canUseRedis() && this.redis) {
      try {
        let cursor = "0";
        do {
          const [nextCursor, keys] = await this.redis.scan(
            cursor,
            "MATCH",
            fullPattern,
            "COUNT",
            100
          );
          cursor = nextCursor;
          if (keys.length > 0) {
            await this.redis.del(...keys);
            removed += keys.length;
          }
        } while (cursor !== "0");
      } catch (err) {
        this.markRedisFailure(err instanceof Error ? err.message : "Redis scan/del failed");
      }
    }

    this.stats.invalidations += 1;
    return removed;
  }

  /**
   * Cache-aside helper with single-flight in-process request deduplication
   * to prevent cache stampedes when popular keys expire.
   */
  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    fetcher: () => Promise<T>,
    options: { jitter?: boolean; cacheNull?: boolean } = {}
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const fullKey = this.normalizeKey(key);
    const existingFlight = this.inFlight.get(fullKey) as Promise<T> | undefined;
    if (existingFlight) {
      return existingFlight;
    }

    const promise = (async () => {
      try {
        const fresh = await fetcher();
        if (fresh !== undefined && (fresh !== null || options.cacheNull)) {
          await this.set(key, fresh, ttlSeconds, options.jitter ?? true);
        }
        return fresh;
      } finally {
        this.inFlight.delete(fullKey);
      }
    })();

    this.inFlight.set(fullKey, promise);
    return promise;
  }

  status(): { provider: "redis" | "memory"; connected: boolean } {
    return {
      provider: this.canUseRedis() ? "redis" : "memory",
      connected: true,
    };
  }

  getDiagnostics(): CacheDiagnostics {
    const total = this.stats.hits + this.stats.misses;
    const namespaces: Record<string, NamespaceCounter> = {};
    for (const [ns, counts] of this.stats.namespaces.entries()) {
      namespaces[ns] = { ...counts };
    }
    return {
      provider: this.canUseRedis() ? "redis" : "memory",
      redisConnected: this.isRedisConnected,
      circuitOpen: Date.now() < this.circuitOpenUntil,
      hits: this.stats.hits,
      misses: this.stats.misses,
      hitRatio: total > 0 ? Number((this.stats.hits / total).toFixed(3)) : 1,
      errors: this.stats.errors,
      invalidations: this.stats.invalidations,
      avgReadLatencyMs:
        this.stats.readCount > 0
          ? Number((this.stats.totalReadLatencyMs / this.stats.readCount).toFixed(3))
          : 0,
      memoryKeys: this.memoryStore.size,
      namespaces,
    };
  }

  clearMemory(): void {
    this.memoryStore.clear();
  }
}

export const cache = new CacheService();

export const getCache = <T>(key: string) => cache.get<T>(key);
export const setCache = <T>(key: string, value: T, ttlSeconds?: number) =>
  cache.set<T>(key, value, ttlSeconds);
export const deleteCache = (key: string) => cache.del(key);
export const invalidateCache = (key: string) => cache.del(key);
export const deleteCacheByPattern = (pattern: string) => cache.delPattern(pattern);
export const getOrSetCache = <T>(
  key: string,
  ttlSeconds: number,
  fetchFn: () => Promise<T>,
  options?: { jitter?: boolean; cacheNull?: boolean }
) => cache.getOrSet<T>(key, ttlSeconds, fetchFn, options);
