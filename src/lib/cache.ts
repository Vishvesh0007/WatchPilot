import Redis from "ioredis";
import { env } from "./env";
import { logger } from "./logger";

interface MemoryEntry {
  value: string;
  expiresAt: number | null;
}

class CacheService {
  private redis: Redis | null = null;
  private memoryStore: Map<string, MemoryEntry> = new Map();
  private isRedisConnected: boolean = false;

  constructor() {
    if (process.env.NODE_ENV !== "test") {
      try {
        this.redis = new Redis(env.REDIS_URL, {
          lazyConnect: true,
          maxRetriesPerRequest: 1,
          retryStrategy(times) {
            if (times > 2) return null;
            return Math.min(times * 100, 1000);
          },
        });

        this.redis.on("connect", () => {
          this.isRedisConnected = true;
          logger.info("Redis cache connected successfully");
        });

        this.redis.on("error", (err) => {
          this.isRedisConnected = false;
          logger.warn("Redis unavailable, using memory cache fallback", { error: err.message });
        });

        // Trigger connection asynchronously
        this.redis.connect().catch(() => {
          this.isRedisConnected = false;
        });
      } catch (err) {
        logger.warn("Redis initialization failed, fallback to memory store", {}, err);
        this.redis = null;
      }
    }
  }

  async get<T>(key: string): Promise<T | null> {
    if (this.isRedisConnected && this.redis) {
      try {
        const data = await this.redis.get(key);
        return data ? JSON.parse(data) : null;
      } catch {
        // Fall back to memory cache
      }
    }

    const item = this.memoryStore.get(key);
    if (!item) return null;

    if (item.expiresAt && Date.now() > item.expiresAt) {
      this.memoryStore.delete(key);
      return null;
    }

    try {
      return JSON.parse(item.value);
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const serialized = JSON.stringify(value);

    if (this.isRedisConnected && this.redis) {
      try {
        if (ttlSeconds) {
          await this.redis.setex(key, ttlSeconds, serialized);
        } else {
          await this.redis.set(key, serialized);
        }
        return;
      } catch {
        // Fall through to memory store
      }
    }

    const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
    this.memoryStore.set(key, { value: serialized, expiresAt });
  }

  async del(key: string): Promise<void> {
    if (this.isRedisConnected && this.redis) {
      try {
        await this.redis.del(key);
      } catch {
        // Ignore
      }
    }
    this.memoryStore.delete(key);
  }

  status(): { provider: "redis" | "memory"; connected: boolean } {
    return {
      provider: this.isRedisConnected ? "redis" : "memory",
      connected: true,
    };
  }
}

export const cache = new CacheService();
