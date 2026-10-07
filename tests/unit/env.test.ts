import { describe, it, expect } from "vitest";
import { env } from "@/lib/env";

describe("Environment Configuration", () => {
  it("loads validated environment with fallbacks", () => {
    expect(env.DATABASE_URL).toBeDefined();
    expect(env.DEFAULT_REGION).toBe("IN");
    expect(env.NEXT_PUBLIC_SITE_URL).toContain("http");
    expect(env.AUTH_SECRET.length).toBeGreaterThanOrEqual(16);
  });
});
