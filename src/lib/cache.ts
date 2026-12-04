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
const REDIS_READY_WAIT_MS = 250;
const REDIS_CIRCUIT_COOLDOWN_MS = 30_000;
const MAX_MEMORY_ENTRIES = 1000;
const MAX_RATE_LIMIT_MEMORY_ENTRIES = 5000;
const RATE_LIMIT_KEY_PREFIX = `${CACHE_PREFIX}ratelimit:`;

type RedisLikeStatus =
  | "wait"
  | "reconnecting"
  | "connecting"
  | "connect"
  | "ready"
  | "close"
  | "end";

type GlobalCacheState = typeof globalThis & {
  __watchpilotRedisClient?: Redis | null;
  __watchpilotRedisUrl?: string;
  __watchpilotCacheService?: CacheService;
};

const sharedConnectPromises = new WeakMap<object, Promise<void>>();
const loggedRedisClients = new WeakSet<object>();

function getGlobalCacheState(): GlobalCacheState {
  return globalThis as GlobalCacheState;
}

export function isBuildPhase(): boolean {
  const phase = process.env.NEXT_PHASE;
  return phase === "phase-production-build" || phase === "phase-export";
}

function getConfiguredRedisUrl(): string | null {
  const raw = process.env.REDIS_URL ?? env.REDIS_URL;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

function shouldInitializeRedis(): boolean {
  if (isBuildPhase()) return false;
  if (process.env.NODE_ENV === "test") return false;
  return getConfiguredRedisUrl() !== null;
}

export function getOrCreateRedisClient(): Redis | null {
  if (!shouldInitializeRedis()) return null;

  const redisUrl = getConfiguredRedisUrl();
  if (!redisUrl) return null;

  const g = getGlobalCacheState();
  if (
    g.__watchpilotRedisClient &&
    g.__watchpilotRedisUrl === redisUrl &&
    (g.__watchpilotRedisClient as { status?: RedisLikeStatus }).status !== "end"
  ) {
    return g.__watchpilotRedisClient;
  }

  try {
    const client = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: REDIS_CONNECT_TIMEOUT_MS,
      commandTimeout: REDIS_COMMAND_TIMEOUT_MS,
      enableOfflineQueue: false,
      retryStrategy(times) {
        return Math.min(times * 500, REDIS_CIRCUIT_COOLDOWN_MS);
      },
    });

    g.__watchpilotRedisClient = client;
    g.__watchpilotRedisUrl = redisUrl;
    return client;
  } catch (err) {
    logger.warn("Redis initialization failed, fallback to memory store", {}, err);
    g.__watchpilotRedisClient = null;
    return null;
  }
}

export function resetRedisSingletonForTests(): void {
  const g = getGlobalCacheState();
  const existing = g.__watchpilotRedisClient;
  if (existing && typeof existing.disconnect === "function") {
    try {
      existing.disconnect();
    } catch {
      // Ignore cleanup errors in test teardown
    }
  }
  delete g.__watchpilotRedisClient;
  delete g.__watchpilotRedisUrl;
  delete g.__watchpilotCacheService;
}

export class CacheService {
  private redis: Redis | null = null;
  private memoryStore: Map<string, MemoryEntry> = new Map();
  private rateLimitMemoryStore: Map<string, MemoryEntry> = new Map();
  private inFlight: Map<string, Promise<unknown>> = new Map();
  private isRedisConnected = false;
  private circuitOpenUntil = 0;
  private connectPromise: Promise<void> | null = null;
  private readyWaitPromise: Promise<boolean> | null = null;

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
      this.attachRedisClient(customRedisClient);
      return;
    }

    const client = getOrCreateRedisClient();
    if (client) {
      this.attachRedisClient(client);
    }
  }

  private attachRedisClient(client: Redis | null) {
    this.redis = client;
    if (!client) {
      this.isRedisConnected = false;
      return;
    }

    const status = (client as { status?: RedisLikeStatus }).status;
    // Plain test mocks without `.status` maintain legacy immediate-ready behavior;
    // real ioredis or stateful mocks require status === "ready".
    this.isRedisConnected = typeof status === "string" ? status === "ready" : true;

    const shouldLogLifecycle = !loggedRedisClients.has(client);
    if (shouldLogLifecycle) {
      loggedRedisClients.add(client);
    }

    if (typeof (client as { on?: unknown }).on === "function") {
      client.on("connect", () => {
        // TCP connected, NOT yet ready (TLS/AUTH may still be in progress).
      });

      client.on("ready", () => {
        const wasConnected = this.isRedisConnected;
        this.isRedisConnected = true;
        this.circuitOpenUntil = 0;
        if (!wasConnected && shouldLogLifecycle) {
          logger.info("Redis cache connected successfully");
        }
      });

      client.on("reconnecting", () => {
        this.isRedisConnected = false;
      });

      client.on("close", () => {
        this.isRedisConnected = false;
      });

      client.on("end", () => {
        this.isRedisConnected = false;
        this.connectPromise = null;
        sharedConnectPromises.delete(client);
      });

      client.on("error", (err) => {
        this.markRedisFailure(err?.message || "Redis connection error", shouldLogLifecycle);
      });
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

  private markRedisFailure(reason: string, allowLog = true) {
    const wasConnected = this.isRedisConnected;
    const now = Date.now();
    const shouldLog = allowLog && (wasConnected || now >= this.circuitOpenUntil);
    this.isRedisConnected = false;
    this.stats.errors += 1;
    this.circuitOpenUntil = now + REDIS_CIRCUIT_COOLDOWN_MS;
    if (shouldLog) {
      logger.warn("Redis unavailable, using memory cache fallback", { error: reason });
    }
  }

  private canUseRedis(): boolean {
    if (!this.redis || !this.isRedisConnected) return false;
    if (Date.now() < this.circuitOpenUntil) return false;
    const status = (this.redis as { status?: RedisLikeStatus }).status;
    if (typeof status === "string" && status !== "ready") {
      return false;
    }
    return true;
  }

  private startConnect(): void {
    const client = this.redis as
      | (Redis & { status?: RedisLikeStatus; connect?: () => Promise<unknown> })
      | null;
    if (!client || this.connectPromise || sharedConnectPromises.has(client)) return;
    if (typeof client.connect !== "function") return;
    if (
      client.status === "ready" ||
      client.status === "connecting" ||
      client.status === "connect"
    ) {
      return;
    }

    let rawConnectPromise: Promise<unknown>;
    try {
      rawConnectPromise = Promise.resolve(client.connect());
    } catch (err) {
      this.markRedisFailure(err instanceof Error ? err.message : "Redis connect failed");
      return;
    }

    const tracked = rawConnectPromise
      .then(() => undefined)
      .catch((err) => {
        this.markRedisFailure(err instanceof Error ? err.message : "Redis connect failed");
      })
      .finally(() => {
        this.connectPromise = null;
        sharedConnectPromises.delete(client);
      });

    this.connectPromise = tracked;
    sharedConnectPromises.set(client, tracked);
  }

  private waitForReady(timeoutMs: number): Promise<boolean> {
    const client = this.redis as
      | (Redis & {
          status?: RedisLikeStatus;
          once?: (event: string, listener: (...args: unknown[]) => void) => void;
          off?: (event: string, listener: (...args: unknown[]) => void) => void;
          removeListener?: (event: string, listener: (...args: unknown[]) => void) => void;
        })
      | null;

    if (!client) return Promise.resolve(false);
    if (client.status === "ready") {
      this.isRedisConnected = true;
      return Promise.resolve(true);
    }
    if (typeof client.once !== "function") {
      return Promise.resolve(false);
    }

    return new Promise<boolean>((resolve) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | null = null;

      const cleanup = () => {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        const remove =
          typeof client.off === "function"
            ? client.off.bind(client)
            : typeof client.removeListener === "function"
              ? client.removeListener.bind(client)
              : null;
        if (remove) {
          remove("ready", onReady);
          remove("error", onFail);
          remove("close", onFail);
          remove("end", onFail);
        }
      };

      const finish = (ready: boolean) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(ready);
      };

      const onReady = () => {
        this.isRedisConnected = true;
        this.circuitOpenUntil = 0;
        finish(true);
      };

      const onFail = () => {
        finish(false);
      };

      timer = setTimeout(() => {
        finish(client.status === "ready");
      }, timeoutMs);
      if (typeof timer.unref === "function") {
        timer.unref();
      }

      client.once!("ready", onReady);
      client.once!("error", onFail);
      client.once!("close", onFail);
      client.once!("end", onFail);

      if (client.status === "ready") {
        onReady();
      } else if (client.status === "end" || client.status === "close") {
        onFail();
      }
    });
  }

  private async ensureRedisReady(): Promise<boolean> {
    if (!this.redis) return false;

    const status = (this.redis as { status?: RedisLikeStatus }).status;
    // Plain test mocks without `.status` maintain legacy immediate-ready behavior
    if (typeof status !== "string") {
      return this.isRedisConnected && Date.now() >= this.circuitOpenUntil;
    }

    if (Date.now() < this.circuitOpenUntil) {
      return false;
    }

    if (status === "ready") {
      this.isRedisConnected = true;
      return true;
    }

    if (status === "end" || status === "close" || status === "reconnecting") {
      this.isRedisConnected = false;
      return false;
    }

    if (status === "wait") {
      this.startConnect();
    }

    if (!this.readyWaitPromise) {
      this.readyWaitPromise = this.waitForReady(REDIS_READY_WAIT_MS).finally(() => {
        this.readyWaitPromise = null;
      });
    }

    await this.readyWaitPromise;
    return this.canUseRedis();
  }

  private isRateLimitKey(namespacedKey: string): boolean {
    return namespacedKey.startsWith(RATE_LIMIT_KEY_PREFIX);
  }

  private getMemoryStoreForKey(namespacedKey: string): Map<string, MemoryEntry> {
    return this.isRateLimitKey(namespacedKey) ? this.rateLimitMemoryStore : this.memoryStore;
  }

  private setMemory(namespacedKey: string, serialized: string, ttlSeconds?: number) {
    const store = this.getMemoryStoreForKey(namespacedKey);
    const maxEntries = this.isRateLimitKey(namespacedKey)
      ? MAX_RATE_LIMIT_MEMORY_ENTRIES
      : MAX_MEMORY_ENTRIES;

    if (store.size >= maxEntries && !store.has(namespacedKey)) {
      const now = Date.now();
      for (const [k, v] of store.entries()) {
        if (v.expiresAt && now > v.expiresAt) {
          store.delete(k);
        }
      }
      if (store.size >= maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey) store.delete(oldestKey);
      }
    }

    const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
    store.set(namespacedKey, { value: serialized, expiresAt });
  }

  async get<T>(key: string): Promise<T | null> {
    const start = performance.now();
    const fullKey = this.normalizeKey(key);

    if ((await this.ensureRedisReady()) && this.canUseRedis() && this.redis) {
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

    const store = this.getMemoryStoreForKey(fullKey);
    const item = store.get(fullKey);
    if (!item) {
      this.recordAccess(fullKey, false, performance.now() - start);
      return null;
    }

    if (item.expiresAt && Date.now() > item.expiresAt) {
      store.delete(fullKey);
      this.recordAccess(fullKey, false, performance.now() - start);
      return null;
    }

    try {
      const parsed = JSON.parse(item.value) as T;
      this.recordAccess(fullKey, true, performance.now() - start);
      return parsed;
    } catch {
      store.delete(fullKey);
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

    if ((await this.ensureRedisReady()) && this.canUseRedis() && this.redis) {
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
    this.getMemoryStoreForKey(fullKey).delete(fullKey);

    if ((await this.ensureRedisReady()) && this.canUseRedis() && this.redis) {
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

    if (fullPattern.startsWith(RATE_LIMIT_KEY_PREFIX)) {
      for (const rlKey of Array.from(this.rateLimitMemoryStore.keys())) {
        if (matcher.test(rlKey)) {
          this.rateLimitMemoryStore.delete(rlKey);
          removed += 1;
        }
      }
    }

    if ((await this.ensureRedisReady()) && this.canUseRedis() && this.redis) {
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
      redisConnected: this.canUseRedis(),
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
      memoryKeys: this.memoryStore.size + this.rateLimitMemoryStore.size,
      namespaces,
    };
  }

  clearMemory(): void {
    this.memoryStore.clear();
  }
}

function getSingletonCacheService(): CacheService {
  if (process.env.NODE_ENV === "test" || isBuildPhase()) {
    return new CacheService();
  }
  const g = getGlobalCacheState();
  if (!g.__watchpilotCacheService) {
    g.__watchpilotCacheService = new CacheService();
  }
  return g.__watchpilotCacheService;
}

export const cache = getSingletonCacheService();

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
