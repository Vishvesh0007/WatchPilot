import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getHeroFeaturedMedia, MediaListItem } from "../../src/modules/media/service";
import { HeroBanner } from "../../src/components/home/HeroBanner";

vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
    const { fill: _fill, priority: _priority, ...rest } = props;
    return React.createElement("img", rest);
  },
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children?: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...rest }, children),
}));

function makeHeroItem(overrides: Partial<MediaListItem> = {}): MediaListItem {
  return {
    id: "title-1",
    type: "MOVIE",
    title: "Cosmic Horizon",
    originalTitle: null,
    synopsis: "An interstellar navigator charts an unknown drift across deep space.",
    releaseDate: new Date("2026-05-15T00:00:00Z"),
    runtimeMinutes: 128,
    originCountry: "US",
    rating: 8.4,
    ratingCount: 1500,
    popularity: 95,
    posterUrl: "https://image.tmdb.org/t/p/w500/poster.jpg",
    backdropUrl: "https://image.tmdb.org/t/p/original/backdrop.jpg",
    watchNowLink: null,
    genres: ["Sci-Fi", "Adventure"],
    moods: ["Tense"],
    languages: ["en"],
    availability: [],
    ...overrides,
  };
}

describe("Hero Banner & Featured Media Service", () => {
  it("loads featured hero media from the catalog preferring backdrops", async () => {
    const items = await getHeroFeaturedMedia(5);
    expect(items.length).toBeGreaterThan(0);
    expect(items.length).toBeLessThanOrEqual(5);
    const firstWithBackdrop = items.findIndex((i) => Boolean(i.backdropUrl));
    if (firstWithBackdrop !== -1) {
      expect(firstWithBackdrop).toBe(0);
    }
  });

  it("returns empty markup when hero items list is empty", () => {
    const html = renderToStaticMarkup(React.createElement(HeroBanner, { items: [] }));
    expect(html).toBe("");
  });

  it("renders title, metadata, Watch Now fallback, My List, More Info, and no slider for 1 item", () => {
    const item = makeHeroItem();
    const html = renderToStaticMarkup(React.createElement(HeroBanner, { items: [item] }));

    expect(html).toContain("Cosmic Horizon");
    expect(html).toContain("2026");
    expect(html).toContain("Movie");
    expect(html).toContain("Sci-Fi");
    expect(html).toContain("An interstellar navigator");
    expect(html).toContain('href="/title/title-1"');
    expect(html).toContain("Watch Now");
    expect(html).toContain("My List");
    expect(html).toContain("More Info");
    expect(html).not.toContain('role="tablist"');
    expect(html).not.toContain("Previous featured title");
  });

  it("uses saved external watchNowLink when available on a movie", () => {
    const item = makeHeroItem({
      watchNowLink: "https://watch.example.com/cosmic-horizon",
    });
    const html = renderToStaticMarkup(React.createElement(HeroBanner, { items: [item] }));

    expect(html).toContain('href="https://watch.example.com/cosmic-horizon"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("renders slider indicators and navigation arrows when multiple featured items exist", () => {
    const items = [
      makeHeroItem({ id: "title-1", title: "First Movie" }),
      makeHeroItem({ id: "title-2", title: "Second Movie" }),
    ];
    const html = renderToStaticMarkup(React.createElement(HeroBanner, { items }));

    expect(html).toContain('role="tablist"');
    expect(html).toContain("Show featured title 1: First Movie");
    expect(html).toContain("Show featured title 2: Second Movie");
    expect(html).toContain("Previous featured title");
    expect(html).toContain("Next featured title");
  });

  it("falls back to poster artwork cleanly when backdropUrl is missing", () => {
    const item = makeHeroItem({
      backdropUrl: null,
      posterUrl: "https://image.tmdb.org/t/p/w500/fallback-poster.jpg",
    });
    const html = renderToStaticMarkup(React.createElement(HeroBanner, { items: [item] }));

    expect(html).toContain("https://image.tmdb.org/t/p/w500/fallback-poster.jpg");
    expect(html).toContain("Cosmic Horizon poster");
  });
});
