import { describe, it, expect, beforeEach } from "vitest";
import { rateLimit } from "@/lib/rate-limit";
import { cache } from "@/lib/cache";

describe("Rate Limiting Service", () => {
  beforeEach(async () => {
    await cache.del("ratelimit:test-user-123");
  });

  it("permits requests within allowed quota", async () => {
    const res1 = await rateLimit("test-user-123", 2, 60);
    expect(res1.success).toBe(true);
    expect(res1.remaining).toBe(1);

    const res2 = await rateLimit("test-user-123", 2, 60);
    expect(res2.success).toBe(true);
    expect(res2.remaining).toBe(0);
  });

  it("blocks requests that exceed allowed limit", async () => {
    await rateLimit("test-user-123", 1, 60);
    const blocked = await rateLimit("test-user-123", 1, 60);

    expect(blocked.success).toBe(false);
    expect(blocked.remaining).toBe(0);
  });
});
