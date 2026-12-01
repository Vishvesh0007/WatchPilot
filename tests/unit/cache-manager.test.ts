import { describe, it, expect, vi, beforeEach } from "vitest";
import type Redis from "ioredis";
import { CacheService, cache } from "../../src/lib/cache";
import { stableKeyParams } from "../../src/lib/cache-config";
import {
  invalidateMediaCache,
  invalidateUserRecommendationCache,
} from "../../src/lib/cache-invalidation";
import { JikanAdapter } from "../../src/adapters/metadata/jikan";
import { getHeroFeaturedMedia, getMediaList } from "../../src/modules/media/service";

function createMockRedis(initialStore: Map<string, string> = new Map()) {
  const store = initialStore;
  const mock = {
    get: vi.fn(async (key: string) => store.get(key) ?? null),
    set: vi.fn(async (key: string, value: string) => {
      store.set(key, value);
      return "OK";
    }),
    setex: vi.fn(async (key: string, _ttl: number, value: string) => {
      store.set(key, value);
      return "OK";
    }),
    del: vi.fn(async (...keys: string[]) => {
      let deleted = 0;
      for (const k of keys) {
        if (store.delete(k)) deleted += 1;
      }
      return deleted;
    }),
    scan: vi.fn(async (_cursor: string, _matchArg: string, pattern: string) => {
      const regex = new RegExp(
        "^" + pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$"
      );
      const matched = Array.from(store.keys()).filter((k) => regex.test(k));
      return ["0", matched] as [string, string[]];
    }),
  };
  return { mock: mock as unknown as Redis, raw: mock, store };
}

describe("Centralized Redis Cache Manager & Strategy", () => {
  beforeEach(() => {
    cache.clearMemory();
  });

  it("handles cache miss, set, hit, and JSON serialization including null", async () => {
    const { mock, raw } = createMockRedis();
    const svc = new CacheService(mock);

    expect(await svc.get("missing:key")).toBeNull();
    await svc.set("movie:1", { id: "1", title: "Inception", watchNowLink: null }, 60);

    expect(raw.setex).toHaveBeenCalledTimes(1);
    const hit = await svc.get<{ id: string; title: string; watchNowLink: null }>("movie:1");
    expect(hit).toEqual({ id: "1", title: "Inception", watchNowLink: null });

    const diag = svc.getDiagnostics();
    expect(diag.provider).toBe("redis");
    expect(diag.hits).toBe(1);
    expect(diag.misses).toBe(1);
  });

  it("expires memory entries after TTL elapses", async () => {
    const svc = new CacheService(null);
    vi.useFakeTimers();
    try {
      await svc.set("short:key", { ok: true }, 2);
      expect(await svc.get("short:key")).toEqual({ ok: true });

      vi.advanceTimersByTime(2500);
      expect(await svc.get("short:key")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("falls back to memory seamlessly when Redis fails and opens circuit breaker", async () => {
    const { mock, raw } = createMockRedis();
    (raw.get as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("ECONNREFUSED"));
    (raw.setex as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("ECONNREFUSED"));

    const svc = new CacheService(mock);
    await svc.set("fallback:item", { title: "Resilient Movie" }, 60);

    // Memory fallback still returns the value without throwing
    const val = await svc.get<{ title: string }>("fallback:item");
    expect(val).toEqual({ title: "Resilient Movie" });

    const diag = svc.getDiagnostics();
    expect(diag.provider).toBe("memory");
    expect(diag.circuitOpen).toBe(true);
    expect(diag.errors).toBeGreaterThan(0);
  });

  it("prevents cache stampede via single-flight deduplication in getOrSet", async () => {
    const svc = new CacheService(null);
    let fetchCount = 0;
    const fetcher = async () => {
      fetchCount += 1;
      await new Promise((r) => setTimeout(r, 20));
      return { items: ["title-a", "title-b"] };
    };

    const results = await Promise.all([
      svc.getOrSet("stampede:test", 60, fetcher),
      svc.getOrSet("stampede:test", 60, fetcher),
      svc.getOrSet("stampede:test", 60, fetcher),
    ]);

    expect(fetchCount).toBe(1);
    expect(results[0]).toEqual({ items: ["title-a", "title-b"] });
    expect(results[2]).toEqual({ items: ["title-a", "title-b"] });
  });

  it("deletes matching keys via pattern invalidation", async () => {
    const { mock, store } = createMockRedis();
    const svc = new CacheService(mock);

    await svc.set("media:detail:m1:IN", { region: "IN" }, 60);
    await svc.set("media:detail:m1:US", { region: "US" }, 60);
    await svc.set("media:detail:m2:IN", { region: "IN" }, 60);

    const removed = await svc.delPattern("media:detail:m1:*");
    expect(removed).toBeGreaterThanOrEqual(2);
    expect(await svc.get("media:detail:m1:IN")).toBeNull();
    expect(await svc.get("media:detail:m1:US")).toBeNull();
    expect(await svc.get("media:detail:m2:IN")).toEqual({ region: "IN" });
    expect(store.size).toBe(1);
  });

  it("produces distinct deterministic keys for different search/catalog filters", () => {
    const keyA1 = stableKeyParams({ genre: "action", page: 1, limit: 24 });
    const keyA2 = stableKeyParams({ limit: 24, page: 1, genre: "action" });
    const keyB = stableKeyParams({ genre: "comedy", page: 1, limit: 24 });

    expect(keyA1).toBe(keyA2);
    expect(keyA1).not.toBe(keyB);
  });

  it("isolates user-specific recommendation caches and invalidates per user", async () => {
    await cache.set("user:rec:pref:user-1", { genre: "action" }, 300);
    await cache.set("user:rec:pref:user-2", { genre: "anime" }, 300);

    expect(await cache.get("user:rec:pref:user-1")).toEqual({ genre: "action" });
    expect(await cache.get("user:rec:pref:user-2")).toEqual({ genre: "anime" });

    await invalidateUserRecommendationCache("user-1");

    expect(await cache.get("user:rec:pref:user-1")).toBeNull();
    expect(await cache.get("user:rec:pref:user-2")).toEqual({ genre: "anime" });
  });

  it("invalidates media, details, hero, list, and search caches on admin update", async () => {
    await cache.set("media:item:m-99", { id: "m-99", downloadLink: "https://old.example" }, 300);
    await cache.set("media:detail:m-99:IN", { id: "m-99", watchNowLink: "https://old.example" }, 300);
    await cache.set("media:hero:5", [{ id: "m-99" }], 300);
    await cache.set("media:list:{}", { items: [] }, 300);
    await cache.set("search:action:{}", { items: [] }, 120);

    await invalidateMediaCache("m-99");

    expect(await cache.get("media:item:m-99")).toBeNull();
    expect(await cache.get("media:detail:m-99:IN")).toBeNull();
    expect(await cache.get("media:hero:5")).toBeNull();
    expect(await cache.get("media:list:{}")).toBeNull();
    expect(await cache.get("search:action:{}")).toBeNull();
  });

  it("caches external Jikan metadata on success and does not cache API errors", async () => {
    const adapter = new JikanAdapter();
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    // 1. Failed response must NOT be cached
    fetchSpy.mockResolvedValueOnce(new Response("Rate Limited", { status: 429 }));
    const errRes = await adapter.fetchById("999999");
    expect(errRes).toBeNull();
    expect(await cache.get("ext:jikan:item:999999")).toBeNull();

    // 2. Successful response IS cached and avoids second HTTP call
    fetchSpy.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            mal_id: 123,
            title: "Cached Anime Test",
            type: "Movie",
            score: 8.7,
            scored_by: 1000,
            members: 5000,
            genres: [{ name: "Action" }],
            studios: [{ name: "Test Studio" }],
            titles: [{ title: "Cached Anime Test", type: "Default" }],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const first = await adapter.fetchById("123");
    const second = await adapter.fetchById("123");
    expect(first?.title).toBe("Cached Anime Test");
    expect(second?.title).toBe("Cached Anime Test");
    expect(fetchSpy).toHaveBeenCalledTimes(2); // 1 error + 1 success (third call served from cache)

    fetchSpy.mockRestore();
  });

  it("caches homepage hero and catalog data even when Redis is unavailable", async () => {
    const heroFirst = await getHeroFeaturedMedia(5);
    const listFirst = await getMediaList({ sort: "trending", limit: 12 });

    expect(heroFirst.length).toBeGreaterThan(0);
    expect(listFirst.items.length).toBeGreaterThan(0);

    const heroSecond = await getHeroFeaturedMedia(5);
    const listSecond = await getMediaList({ sort: "trending", limit: 12 });
    expect(heroSecond.length).toBe(heroFirst.length);
    expect(listSecond.items.length).toBe(listFirst.items.length);
  });
});
