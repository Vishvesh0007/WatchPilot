import { describe, it, expect } from "vitest";
import { buildCanonicalUrl, constructSeoMetadata } from "@/lib/seo";
import { brand } from "@/config/brand";

describe("SEO Metadata & Canonical Generation", () => {
  it("builds clean canonical URL without duplicate slashes", () => {
    const url1 = buildCanonicalUrl("/title/spirited-away");
    expect(url1).toBe(`${brand.baseUrl}/title/spirited-away`);

    const url2 = buildCanonicalUrl("genre/anime/");
    expect(url2).toBe(`${brand.baseUrl}/genre/anime`);
  });

  it("handles pagination strictly: page 1 has no query, page > 1 appends ?page=N", () => {
    const page1 = buildCanonicalUrl("/genre/anime", 1);
    expect(page1).toBe(`${brand.baseUrl}/genre/anime`);

    const page2 = buildCanonicalUrl("/genre/anime", 2);
    expect(page2).toBe(`${brand.baseUrl}/genre/anime?page=2`);

    const page5 = buildCanonicalUrl("/search?page=1", 5);
    expect(page5).toBe(`${brand.baseUrl}/search?page=5`);
  });

  it("emits indexable robots directive when quality gate conditions are satisfied", () => {
    const meta = constructSeoMetadata({
      title: "Best Cyberpunk Anime",
      description: "Discover curated cyberpunk anime with verified legal streaming.",
      path: "/list/best-cyberpunk-anime",
      itemCount: 12,
      intro: "A definitive editorial guide examining top-rated cyberpunk anime classics and futuristic masterpieces.",
    });

    expect(meta.alternates?.canonical).toBe(`${brand.baseUrl}/list/best-cyberpunk-anime`);
    expect(meta.robots).toEqual(
      expect.objectContaining({
        index: true,
        follow: true,
      })
    );
  });

  it("emits noindex when page contains fewer than 8 items (thin-content gate)", () => {
    const meta = constructSeoMetadata({
      title: "Rare Niche Anime",
      description: "Niche collection with very few items.",
      path: "/list/rare-niche",
      itemCount: 3,
      intro: "This is a great collection with enough text to pass the intro length check for testing.",
    });

    expect(meta.robots).toEqual(
      expect.objectContaining({
        index: false,
        follow: true,
      })
    );
  });

  it("emits noindex when forceNoIndex is explicitly specified", () => {
    const meta = constructSeoMetadata({
      title: "Admin Panel",
      description: "Private area",
      path: "/admin",
      forceNoIndex: true,
    });

    expect(meta.robots).toEqual(
      expect.objectContaining({
        index: false,
        follow: true,
      })
    );
  });
});
