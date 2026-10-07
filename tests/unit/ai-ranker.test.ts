import { describe, it, expect } from "vitest";
import { rankCandidates } from "@/modules/ai/ranker";
import { emptyIntent } from "@/modules/ai/intent-schema";
import { MediaListItem } from "@/modules/media/service";

const mockCandidates: MediaListItem[] = [
  {
    id: "spirited-away",
    type: "ANIME_MOVIE",
    title: "Spirited Away",
    originalTitle: "千と千尋の神隠し",
    synopsis: "A young girl wanders into a world ruled by gods and spirits.",
    releaseDate: new Date("2001-07-20T00:00:00.000Z"),
    runtimeMinutes: 125,
    originCountry: "JP",
    rating: 8.6,
    ratingCount: 1400,
    popularity: 95.0,
    posterUrl: "/posters/spirited-away.webp",
    backdropUrl: "/backdrops/spirited-away.webp",
    genres: ["Animation", "Adventure", "Fantasy"],
    moods: ["Emotional", "Mind-Bending"],
    languages: ["ja"],
    availability: [],
  },
  {
    id: "your-name",
    type: "ANIME_MOVIE",
    title: "Your Name",
    originalTitle: "君の名は。",
    synopsis: "Two teenagers share a profound, magical connection.",
    releaseDate: new Date("2016-08-26T00:00:00.000Z"),
    runtimeMinutes: 107,
    originCountry: "JP",
    rating: 8.4,
    ratingCount: 1200,
    popularity: 92.0,
    posterUrl: "/posters/your-name.webp",
    backdropUrl: "/backdrops/your-name.webp",
    genres: ["Animation", "Drama", "Romance"],
    moods: ["Emotional", "Lighthearted"],
    languages: ["ja"],
    availability: [],
  },
  {
    id: "akira",
    type: "ANIME_MOVIE",
    title: "Akira",
    originalTitle: "AKIRA",
    synopsis: "A secret military project endangers Neo-Tokyo.",
    releaseDate: new Date("1988-07-16T00:00:00.000Z"),
    runtimeMinutes: 124,
    originCountry: "JP",
    rating: 8.0,
    ratingCount: 900,
    popularity: 88.0,
    posterUrl: "/posters/akira.webp",
    backdropUrl: "/backdrops/akira.webp",
    genres: ["Animation", "Action", "Sci-Fi"],
    moods: ["Dark & Gritty", "Tense"],
    languages: ["ja"],
    availability: [],
  },
  {
    id: "short-film",
    type: "ANIME_MOVIE",
    title: "Garden of Words",
    originalTitle: "言の葉の庭",
    synopsis: "A rainy season encounter in Tokyo.",
    releaseDate: new Date("2013-05-31T00:00:00.000Z"),
    runtimeMinutes: 46,
    originCountry: "JP",
    rating: 7.5,
    ratingCount: 500,
    popularity: 70.0,
    posterUrl: "/posters/garden.webp",
    backdropUrl: "/backdrops/garden.webp",
    genres: ["Animation", "Drama", "Romance"],
    moods: ["Emotional"],
    languages: ["ja"],
    availability: [],
  },
];


describe("AI Ranker & Determinism", () => {
  it("enforces hard runtime filtering", () => {
    const intent = {
      ...emptyIntent(),
      max_runtime_minutes: 60,
    };

    const ranked = rankCandidates(mockCandidates, intent);
    expect(ranked.length).toBe(1);
    expect(ranked[0].media.id).toBe("short-film");
    expect(ranked[0].media.runtimeMinutes).toBeLessThanOrEqual(60);
  });

  it("enforces avoid[] filter across genres, moods, and titles", () => {
    const intent = {
      ...emptyIntent(),
      avoid: ["action", "sci-fi"],
    };

    const ranked = rankCandidates(mockCandidates, intent);
    const ids = ranked.map((r) => r.media.id);
    expect(ids).not.toContain("akira");
  });

  it("scores mood matches higher", () => {
    const intent = {
      ...emptyIntent(),
      moods: ["emotional"],
      genres: ["romance"],
    };

    const ranked = rankCandidates(mockCandidates, intent);
    expect(ranked.length).toBeGreaterThan(0);
    // Your Name has both emotional mood and romance genre
    expect(ranked[0].media.id).toBe("your-name");
    expect(ranked[0].topFeatures[0]).toBeDefined();
  });

  it("is completely deterministic given constant inputs", () => {
    const intent = {
      ...emptyIntent(),
      genres: ["animation", "drama"],
      moods: ["emotional"],
      max_runtime_minutes: 130,
    };

    const run1 = rankCandidates(mockCandidates, intent);
    const run2 = rankCandidates(mockCandidates, intent);

    expect(run1.length).toBe(run2.length);
    for (let i = 0; i < run1.length; i++) {
      expect(run1[i].media.id).toBe(run2[i].media.id);
      expect(run1[i].fitScore).toBe(run2[i].fitScore);
      expect(run1[i].topFeatures).toEqual(run2[i].topFeatures);
    }
  });

  it("assigns top-2 feature labels accurately", () => {
    const intent = {
      ...emptyIntent(),
      genres: ["animation"],
      moods: ["tense"],
      max_runtime_minutes: 130,
    };

    const ranked = rankCandidates(mockCandidates, intent);
    const topItem = ranked.find((r) => r.media.id === "akira");
    expect(topItem).toBeDefined();
    expect(topItem!.topFeatures.length).toBe(2);
  });
});
