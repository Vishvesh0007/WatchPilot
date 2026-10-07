import { describe, it, expect } from "vitest";
import { containsUrl, validateZeroUrlText, sanitizeText } from "@/lib/sanitizer";
import { createReview, submitTitleSuggestion } from "@/modules/user/service";

describe("Review and Submission Zero-URL Policy", () => {
  const illicitSnippets = [
    "Check out https://piratestream.to/watch for free streaming",
    "Go to http://movies-download.xyz now",
    "Visit www.freemoviesonline.com to stream",
    "Stream from 192.168.1.1:8080/file",
    "magnet:?xt=urn:btih:3b3e6e872d8e090f",
    "Download the torrent file here",
    "Watch anime on kickassanime.ru directly",
    "Stream it at fmovies.to",
  ];

  const lawfulCleanSnippets = [
    "An astonishing visual spectacle with an incredible musical score.",
    "A bit slow in the second act, but the climax was completely worth it.",
    "Studio Ghibli truly outdid themselves with the atmospheric animation.",
    "One of the best sci-fi films of the 21st century.",
  ];

  it("identifies all prohibited URLs and transfer schemes", () => {
    for (const snippet of illicitSnippets) {
      expect(containsUrl(snippet)).toBe(true);
      const validation = validateZeroUrlText(snippet, "Review");
      expect(validation.isValid).toBe(false);
      expect(validation.error).toContain("External URLs are strictly prohibited");
    }
  });

  it("passes clean, lawful text without false positives", () => {
    for (const snippet of lawfulCleanSnippets) {
      expect(containsUrl(snippet)).toBe(false);
      const validation = validateZeroUrlText(snippet, "Review");
      expect(validation.isValid).toBe(true);
      expect(validation.error).toBeUndefined();
    }
  });

  it("rejects reviews containing external URLs via createReview", async () => {
    await expect(
      createReview(
        "test-reviewer",
        "spirited-away",
        "Watch this free online at https://illegal-stream.com"
      )
    ).rejects.toThrow("External URLs are strictly prohibited on WatchPilot.");
  });

  it("accepts valid text-only reviews", async () => {
    const review = await createReview(
      "test-reviewer",
      "spirited-away",
      "A stunning and visually breathtaking animated classic."
    );
    expect(review.id).toBeDefined();
    expect(review.status).toBe("PUBLISHED");
    expect(review.body).toContain("stunning and visually breathtaking");
  });

  it("rejects title suggestions containing external URLs", async () => {
    await expect(
      submitTitleSuggestion({
        title: "Check https://scam-site.org for movie",
        year: 2024,
      })
    ).rejects.toThrow("External URLs are strictly prohibited");

    await expect(
      submitTitleSuggestion({
        title: "Clean Movie Title",
        reason: "Available on www.torrentsite.com",
      })
    ).rejects.toThrow("External URLs are strictly prohibited");
  });

  it("enforces rate limits on title suggestions (max 5 per hour)", async () => {
    const uniqueEmail = `test-ratelimit-${Date.now()}@example.com`;

    // 5 suggestions succeed
    for (let i = 1; i <= 5; i++) {
      const res = await submitTitleSuggestion({
        title: `Suggested Movie #${i}`,
        submitterEmail: uniqueEmail,
      });
      expect(res.success).toBe(true);
    }

    // 6th suggestion fails with rate limit error
    await expect(
      submitTitleSuggestion({
        title: "Suggested Movie #6",
        submitterEmail: uniqueEmail,
      })
    ).rejects.toThrow(/rate limit/i);
  });
});
