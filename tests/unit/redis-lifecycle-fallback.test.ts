import { EventEmitter } from "node:events";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type Redis from "ioredis";
import {
  CacheService,
  resetRedisSingletonForTests,
} from "@/lib/cache";
import { rateLimit } from "@/lib/rate-limit";

class FakeEventedRedis extends EventEmitter {
  status:
    | "wait"
    | "reconnecting"
    | "connecting"
    | "connect"
    | "ready"
    | "close"
    | "end";
  store = new Map<string, string>();
  connectCalls = 0;
  connectBehavior: () => Promise<void>;

  constructor(
    initialStatus: FakeEventedRedis["status"] = "wait",
    connectBehavior?: () => Promise<void>
  ) {
    super();
    this.status = initialStatus;
    this.connectBehavior =
      connectBehavior ??
      (async () => {
        this.status = "connecting";
        this.status = "connect";
        this.emit("connect");
        this.status = "ready";
        this.emit("ready");
      });
  }

  connect = vi.fn(async () => {
    this.connectCalls += 1;
    return this.connectBehavior();
  });

  disconnect = vi.fn(() => {
    this.status = "end";
    this.emit("end");
  });

  get = vi.fn(async (key: string) => {
    if (this.status !== "ready") {
      throw new Error("Stream isn't writeable and enableOfflineQueue options is false");
    }
    return this.store.get(key) ?? null;
  });

  set = vi.fn(async (key: string, value: string) => {
    if (this.status !== "ready") {
      throw new Error("Stream isn't writeable and enableOfflineQueue options is false");
    }
    this.store.set(key, value);
    return "OK";
  });

  setex = vi.fn(async (key: string, _ttl: number, value: string) => {
    if (this.status !== "ready") {
      throw new Error("Stream isn't writeable and enableOfflineQueue options is false");
    }
    this.store.set(key, value);
    return "OK";
  });

  del = vi.fn(async (...keys: string[]) => {
    if (this.status !== "ready") {
      throw new Error("Stream isn't writeable and enableOfflineQueue options is false");
    }
    let deleted = 0;
    for (const k of keys) {
      if (this.store.delete(k)) deleted += 1;
    }
    return deleted;
  });

  scan = vi.fn(async (_cursor: string, _match: string, pattern: string) => {
    if (this.status !== "ready") {
      throw new Error("Stream isn't writeable and enableOfflineQueue options is false");
    }
    const regex = new RegExp(
      "^" + pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$"
    );
    return ["0", Array.from(this.store.keys()).filter((k) => regex.test(k))] as [
      string,
      string[],
    ];
  });
}

describe("Redis Initialization, Readiness Lifecycle & Fallback", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetRedisSingletonForTests();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    resetRedisSingletonForTests();
    process.env = { ...originalEnv };
    vi.resetModules();
    vi.doUnmock("ioredis");
    vi.useRealTimers();
  });

  it("1. does not initialize a Redis connection during Next.js production build or static export", async () => {
    vi.resetModules();
    const redisCtorSpy = vi.fn();

    vi.doMock("ioredis", () => ({
      default: vi.fn((...args: unknown[]) => {
        redisCtorSpy(...args);
        return new FakeEventedRedis("wait");
      }),
    }));

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    vi.stubEnv("REDIS_URL", "redis://localhost:6379");

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    const { cache: buildCache, isBuildPhase } = await import("@/lib/cache");
    expect(isBuildPhase()).toBe(true);
    expect(redisCtorSpy).not.toHaveBeenCalled();

    await buildCache.set("media:hero:5", [{ id: "m1" }], 60);
    expect(await buildCache.get("media:hero:5")).toEqual([{ id: "m1" }]);
    expect(buildCache.status().provider).toBe("memory");
    expect(redisCtorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
    expect(infoSpy).not.toHaveBeenCalled();
  });

  it("2. permits Redis cache operations once client reaches ready state and preserves keys/TTLs", async () => {
    const fake = new FakeEventedRedis("wait");
    const svc = new CacheService(fake as unknown as Redis);

    // Not connected prematurely before ready
    expect(svc.status().provider).toBe("memory");

    fake.status = "connect";
    fake.emit("connect");
    // TCP "connect" alone must NOT enable commands before "ready"
    expect(svc.getDiagnostics().redisConnected).toBe(false);

    fake.status = "ready";
    fake.emit("ready");

    await svc.set("media:hero:5", { featured: ["m1"] }, 300);
    expect(fake.setex).toHaveBeenCalledWith(
      "wp:v1:media:hero:5",
      300,
      JSON.stringify({ featured: ["m1"] })
    );

    const val = await svc.get<{ featured: string[] }>("media:hero:5");
    expect(val).toEqual({ featured: ["m1"] });
    expect(svc.getDiagnostics().provider).toBe("redis");
  });

  it("3a. waits within a bounded window during startup connection and succeeds once ready without unwriteable errors", async () => {
    const fake = new FakeEventedRedis("wait", async () => {
      fake.status = "connecting";
      await new Promise((r) => setTimeout(r, 15));
      fake.status = "connect";
      fake.emit("connect");
      await new Promise((r) => setTimeout(r, 15));
      fake.status = "ready";
      fake.emit("ready");
    });

    const svc = new CacheService(fake as unknown as Redis);

    await Promise.all([
      svc.set("startup:key", { ok: true }, 60),
      svc.get("startup:key"),
    ]);

    expect(fake.connectCalls).toBe(1);
    expect(fake.setex).toHaveBeenCalledTimes(1);
    expect(await svc.get("startup:key")).toEqual({ ok: true });
    expect(svc.getDiagnostics().errors).toBe(0);
  });

  it("3b. falls back safely within bounded timeout if Redis stays connecting and never runs commands when unready", async () => {
    const fake = new FakeEventedRedis("connecting", async () => {
      // Never emits ready during startup window
    });

    const svc = new CacheService(fake as unknown as Redis);
    await svc.set("slow:startup", { fallback: true }, 60);

    expect(fake.setex).not.toHaveBeenCalled();
    expect(fake.get).not.toHaveBeenCalled();

    const result = await svc.get<{ fallback: boolean }>("slow:startup");
    expect(result).toEqual({ fallback: true });
    expect(svc.getDiagnostics().provider).toBe("memory");
  });

  it("4. handles Redis connection loss and command errors without crashing or unhandled rejections", async () => {
    const fake = new FakeEventedRedis("ready");
    const svc = new CacheService(fake as unknown as Redis);

    await svc.set("home:featured", [{ id: "m1" }], 120);

    // Simulate abrupt connection failure & close
    fake.status = "close";
    fake.emit("error", new Error("ECONNRESET"));
    fake.emit("close");

    expect(svc.getDiagnostics().provider).toBe("memory");
    expect(svc.getDiagnostics().circuitOpen).toBe(true);

    // Homepage / app reads and writes continue working via memory
    expect(await svc.get("home:featured")).toEqual([{ id: "m1" }]);
    await svc.set("home:secondary", [{ id: "m2" }], 120);
    expect(await svc.get("home:secondary")).toEqual([{ id: "m2" }]);
    expect(fake.get).not.toHaveBeenCalled();
  });

  it("5. automatically restores Redis cache usage when client reconnects and becomes ready", async () => {
    const fake = new FakeEventedRedis("ready");
    const svc = new CacheService(fake as unknown as Redis);

    await svc.set("catalog:page1", { count: 10 }, 60);
    expect(fake.setex).toHaveBeenCalledTimes(1);

    // Drop connection -> opens circuit & uses memory
    fake.status = "reconnecting";
    fake.emit("error", new Error("ETIMEDOUT"));
    fake.emit("reconnecting");
    expect(svc.getDiagnostics().provider).toBe("memory");
    expect(svc.getDiagnostics().circuitOpen).toBe(true);

    // Reconnect succeeds -> closes circuit & restores Redis
    fake.status = "connect";
    fake.emit("connect");
    fake.status = "ready";
    fake.emit("ready");

    expect(svc.getDiagnostics().provider).toBe("redis");
    expect(svc.getDiagnostics().circuitOpen).toBe(false);

    await svc.set("catalog:page2", { count: 20 }, 60);
    expect(fake.setex).toHaveBeenCalledTimes(2);
    expect(await svc.get("catalog:page2")).toEqual({ count: 20 });
  });

  it("6. enforces security-sensitive rate limits in memory fallback even under heavy cache traffic and invalidations", async () => {
    // Force offline/failing Redis via singleton mock or module cache
    const emailKey = `login:victim-${Date.now()}@example.com`;
    const resetKey = `pwreset:victim-${Date.now()}@example.com`;

    const { cache } = await import("@/lib/cache");
    // Exhaust login limit (5 in test scenario)
    for (let i = 0; i < 5; i++) {
      const res = await rateLimit(emailKey, 5, 300);
      expect(res.success).toBe(true);
    }

    // Flood regular memory cache past MAX_MEMORY_ENTRIES (1000) and invalidate media cache
    for (let i = 0; i < 1100; i++) {
      await cache.set(`media:item:flood-${i}`, { id: i }, 60);
    }
    await cache.delPattern("media:*");
    cache.clearMemory();

    // Security rate limit must NOT have been evicted by catalog traffic or clearMemory
    const blocked = await rateLimit(emailKey, 5, 300);
    expect(blocked.success).toBe(false);
    expect(blocked.remaining).toBe(0);

    // Also verify CacheService in broken Redis fallback enforces rate limit key protection
    const fake = new FakeEventedRedis("close");
    const svc = new CacheService(fake as unknown as Redis);
    fake.emit("error", new Error("Redis offline"));

    await svc.set(`ratelimit:${resetKey}`, 5, 600);
    for (let i = 0; i < 1050; i++) {
      await svc.set(`search:flood:${i}`, { q: i }, 60);
    }
    expect(await svc.get<number>(`ratelimit:${resetKey}`)).toBe(5);

    await cache.del(`ratelimit:${emailKey}`);
  });

  it("7. maintains a single Redis client singleton and never creates duplicate clients or connect calls", async () => {
    vi.resetModules();
    const createdInstances: FakeEventedRedis[] = [];
    const redisCtorMock = vi.fn(() => {
      const instance = new FakeEventedRedis("wait");
      createdInstances.push(instance);
      return instance;
    });

    vi.doMock("ioredis", () => ({
      default: redisCtorMock,
    }));

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PHASE", "");
    vi.stubEnv("REDIS_URL", "redis://localhost:6379");

    const cacheMod = await import("@/lib/cache");
    const c1 = cacheMod.getOrCreateRedisClient();
    const c2 = cacheMod.getOrCreateRedisClient();
    const svc1 = new cacheMod.CacheService();
    const svc2 = new cacheMod.CacheService();

    expect(c1).not.toBeNull();
    expect(c1).toBe(c2);
    expect(redisCtorMock).toHaveBeenCalledTimes(1);
    expect(createdInstances).toHaveLength(1);

    // Concurrent reads/writes on startup trigger connect() only once
    await Promise.all([
      svc1.set("singleton:k1", { a: 1 }, 60),
      svc2.get("singleton:k1"),
      cacheMod.cache.get("singleton:k1"),
    ]);

    expect(createdInstances[0].connectCalls).toBe(1);
    expect(redisCtorMock).toHaveBeenCalledWith(
      "redis://localhost:6379",
      expect.objectContaining({
        lazyConnect: true,
        enableOfflineQueue: false,
      })
    );
  });
});
