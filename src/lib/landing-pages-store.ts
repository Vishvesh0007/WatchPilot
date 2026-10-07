// In-memory fallback store for local development when DB is offline
export const mockLandingPages = new Map<string, any>([
  [
    "lp-1",
    {
      id: "lp-1",
      slug: "best-anime-movies",
      title: "Best Anime Movies of All Time",
      intro:
        "A curated, definitive collection of the most acclaimed, emotionally resonant Japanese animation features with verified legal streaming destinations.",
      seoTitle: "Best Anime Movies of All Time — Where to Watch Legally",
      seoDescription: "Discover the best anime movies of all time.",
      published: true,
      itemCount: 9,
      updatedAt: new Date().toISOString(),
    },
  ],
]);
