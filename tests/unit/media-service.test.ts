import { describe, it, expect } from "vitest";
import {
  getMediaList,
  searchMedia,
  getTaxonomies,
  getMediaById,
  getCatalogCounts,
} from "../../src/modules/media/service";

describe("Media Service & Catalog Filtering", () => {
  it("retrieves catalog items with valid pagination", async () => {
    const res = await getMediaList({ limit: 10 });
    expect(res.items.length).toBeGreaterThan(0);
    expect(res.pagination.page).toBe(1);
    expect(res.pagination.total).toBeGreaterThan(0);
  });

  it("filters accurately by content type", async () => {
    const res = await getMediaList({ type: "ANIME_MOVIE" });
    expect(res.items.length).toBeGreaterThan(0);
    res.items.forEach((item) => {
      expect(item.type).toBe("ANIME_MOVIE");
    });
  });

  it("filters accurately by genre", async () => {
    const res = await getMediaList({ genre: "animation" });
    expect(res.items.length).toBeGreaterThan(0);
    res.items.forEach((item) => {
      const lower = item.genres.map((g) => g.toLowerCase());
      expect(lower).toContain("animation");
    });
  });

  it("filters accurately by language code", async () => {
    const res = await getMediaList({ language: "ja" });
    expect(res.items.length).toBeGreaterThan(0);
    res.items.forEach((item) => {
      expect(item.languages).toContain("ja");
    });
  });

  it("filters accurately by mood mapping", async () => {
    const res = await getMediaList({ mood: "emotional" });
    expect(res.items.length).toBeGreaterThan(0);
    res.items.forEach((item) => {
      const lower = item.moods.map((m) => m.toLowerCase());
      expect(lower).toContain("emotional");
    });
  });

  it("sorts correctly by popularity (viewed)", async () => {
    const res = await getMediaList({ sort: "viewed", limit: 5 });
    for (let i = 0; i < res.items.length - 1; i++) {
      expect(res.items[i].popularity).toBeGreaterThanOrEqual(res.items[i + 1].popularity);
    }
  });

  it("never contains filename-style pirate strings in titles or synopses", async () => {
    const res = await getMediaList({ limit: 50 });
    const pirateStrings = [
      "web-dl",
      "webdl",
      "x264",
      "x265",
      "1080p",
      "720p",
      "480p",
      "bluray",
      "hdtv",
      "yify",
      "eztv",
      "torrent",
    ];

    res.items.forEach((item) => {
      const titleLower = item.title.toLowerCase();
      const synopsisLower = (item.synopsis || "").toLowerCase();

      pirateStrings.forEach((str) => {
        expect(titleLower).not.toContain(str);
        expect(synopsisLower).not.toContain(str);
      });
    });
  });

  it("ensures all availability links are secure HTTPS links", async () => {
    const res = await getMediaList({ limit: 50 });
    res.items.forEach((item) => {
      item.availability.forEach((av) => {
        expect(av.url.startsWith("https://")).toBe(true);
        expect(av.provider).toBeDefined();
        expect(av.region).toBeDefined();
      });
    });
  });
});

describe("Search Functionality", () => {
  it("finds matching titles by query string", async () => {
    const res = await searchMedia("Your Name");
    expect(res.items.length).toBeGreaterThan(0);
    expect(res.items.some((i) => i.title.toLowerCase().includes("your name"))).toBe(true);
  });

  it("finds titles case-insensitively", async () => {
    const res = await searchMedia("spirited away");
    expect(res.items.length).toBeGreaterThan(0);
    expect(res.items.some((i) => i.title.toLowerCase().includes("spirited"))).toBe(true);
  });

  it("returns taxonomies with live counts", async () => {
    const tax = await getTaxonomies();
    expect(tax.genres.length).toBeGreaterThan(0);
    expect(tax.languages.length).toBeGreaterThan(0);
    expect(tax.moods.length).toBeGreaterThan(0);

    tax.genres.forEach((g) => {
      expect(g.count).toBeGreaterThanOrEqual(0);
    });
  });

  it("retrieves catalog counts successfully", async () => {
    const counts = await getCatalogCounts();
    expect(counts.total).toBeGreaterThan(0);
    expect(counts.addedThisWeek).toBeGreaterThanOrEqual(0);
  });

  it("retrieves single media by ID", async () => {
    const res = await getMediaList({ limit: 1 });
    const first = res.items[0];
    const single = await getMediaById(first.id);
    expect(single).not.toBeNull();
    expect(single?.title).toBe(first.title);
  });
});
