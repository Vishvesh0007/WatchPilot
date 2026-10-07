import { describe, it, expect } from "vitest";
import {
  buildMovieJsonLd,
  buildTvSeriesJsonLd,
  buildItemListJsonLd,
  buildBreadcrumbJsonLd,
} from "@/components/seo/JsonLd";
import { brand } from "@/config/brand";

describe("JSON-LD Structured Data Serializers", () => {
  it("serializes Schema.org Movie structured data", () => {
    const movie = buildMovieJsonLd({
      id: "spirited-away-2001",
      title: "Spirited Away",
      synopsis: "A sullen girl wanders into an enchanted world.",
      posterUrl: "https://example.com/poster.jpg",
      backdropUrl: "https://example.com/backdrop.jpg",
      releaseDate: new Date("2001-07-20"),
      rating: 8.6,
      ratingCount: 850000,
      directors: ["Hayao Miyazaki"],
      cast: ["Rumi Hiiragi", "Miyu Irino"],
    });

    expect(movie["@context"]).toBe("https://schema.org");
    expect(movie["@type"]).toBe("Movie");
    expect(movie.url).toBe(`${brand.baseUrl}/title/spirited-away-2001`);
    expect(movie.name).toBe("Spirited Away");
    expect(movie.datePublished).toBe("2001-07-20");
    expect(movie.director).toEqual([{ "@type": "Person", name: "Hayao Miyazaki" }]);
    expect(movie.actor).toHaveLength(2);
    expect(movie.aggregateRating).toEqual({
      "@type": "AggregateRating",
      ratingValue: 8.6,
      bestRating: 10,
      worstRating: 1,
      ratingCount: 850000,
    });
  });

  it("serializes Schema.org TVSeries structured data", () => {
    const series = buildTvSeriesJsonLd({
      id: "attack-on-titan-2013",
      title: "Attack on Titan",
      synopsis: "Humanity fights for survival against man-eating giants.",
      posterUrl: "https://example.com/aot.jpg",
      releaseDate: "2013-04-07",
      rating: 9.0,
      ratingCount: 500000,
      numberOfSeasons: 4,
    });

    expect(series["@context"]).toBe("https://schema.org");
    expect(series["@type"]).toBe("TVSeries");
    expect(series.url).toBe(`${brand.baseUrl}/title/attack-on-titan-2013`);
    expect(series.numberOfSeasons).toBe(4);
    expect(series.startDate).toBe("2013-04-07");
  });

  it("serializes Schema.org ItemList structured data", () => {
    const list = buildItemListJsonLd(
      "Top Sci-Fi Anime",
      [
        { id: "movie-1", title: "Akira" },
        { id: "movie-2", title: "Ghost in the Shell" },
      ],
      "Essential science fiction anime titles."
    );

    expect(list["@context"]).toBe("https://schema.org");
    expect(list["@type"]).toBe("ItemList");
    expect(list.numberOfItems).toBe(2);
    expect(list.itemListElement).toHaveLength(2);
    expect(list.itemListElement[0]).toEqual({
      "@type": "ListItem",
      position: 1,
      name: "Akira",
      url: `${brand.baseUrl}/title/movie-1`,
    });
  });

  it("serializes Schema.org BreadcrumbList structured data with absolute URLs", () => {
    const breadcrumbs = buildBreadcrumbJsonLd([
      { name: "Home", url: "/" },
      { name: "Genres", url: "/genres" },
      { name: "Animation", url: "/genre/animation" },
    ]);

    expect(breadcrumbs["@context"]).toBe("https://schema.org");
    expect(breadcrumbs["@type"]).toBe("BreadcrumbList");
    expect(breadcrumbs.itemListElement).toHaveLength(3);
    expect(breadcrumbs.itemListElement[2]).toEqual({
      "@type": "ListItem",
      position: 3,
      name: "Animation",
      item: `${brand.baseUrl}/genre/animation`,
    });
  });
});
