import { describe, it, expect } from "vitest";
import { rateLimit } from "@/lib/rate-limit";
import { validateZeroUrlText, sanitizeText } from "@/lib/sanitizer";

describe("Sprint 6: Abuse Controls & Rate Limiting", () => {
  it("enforces sliding-window rate limit threshold and blocks excess requests", async () => {
    const testId = `test-ip-${Date.now()}`;
    const limit = 3;
    const windowSeconds = 60;

    // Requests 1, 2, 3 should be permitted
    const res1 = await rateLimit(testId, limit, windowSeconds);
    expect(res1.success).toBe(true);
    expect(res1.remaining).toBe(2);

    const res2 = await rateLimit(testId, limit, windowSeconds);
    expect(res2.success).toBe(true);
    expect(res2.remaining).toBe(1);

    const res3 = await rateLimit(testId, limit, windowSeconds);
    expect(res3.success).toBe(true);
    expect(res3.remaining).toBe(0);

    // Request 4 should be rejected with 0 remaining
    const res4 = await rateLimit(testId, limit, windowSeconds);
    expect(res4.success).toBe(false);
    expect(res4.remaining).toBe(0);
  });

  it("strictly validates and rejects URLs, file-hosts, and torrent keywords in user submissions", () => {
    const cleanText = "A beautiful and deeply emotional anime film about friendship.";
    expect(validateZeroUrlText(cleanText, "Review").isValid).toBe(true);

    const httpText = "Watch it here: https://pirate-streams.example/watch";
    expect(validateZeroUrlText(httpText, "Review").isValid).toBe(false);

    const torrentText = "Download 1080p torrent magnet link now";
    expect(validateZeroUrlText(torrentText, "Review").isValid).toBe(false);

    const dotComText = "Check stream-free.com for latest rips";
    expect(validateZeroUrlText(dotComText, "Review").isValid).toBe(false);
  });

  it("sanitizes text removing potential XSS tags while preserving readable text", () => {
    const dirty = '<script>alert("hack")</script>Inception is incredible!';
    const cleaned = sanitizeText(dirty);
    expect(cleaned).not.toContain("<script>");
    expect(cleaned).toContain("Inception is incredible!");
  });
});
