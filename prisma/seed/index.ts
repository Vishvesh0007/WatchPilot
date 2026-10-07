import { db } from "../../src/lib/db";
import { logger } from "../../src/lib/logger";

async function main() {
  logger.info("Initializing database seed...");

  // Seed default genres from content model
  const genres = [
    { slug: "action", name: "Action" },
    { slug: "adventure", name: "Adventure" },
    { slug: "animation", name: "Animation" },
    { slug: "comedy", name: "Comedy" },
    { slug: "crime", name: "Crime" },
    { slug: "documentary", name: "Documentary" },
    { slug: "drama", name: "Drama" },
    { slug: "family", name: "Family" },
    { slug: "fantasy", name: "Fantasy" },
    { slug: "horror", name: "Horror" },
    { slug: "mystery", name: "Mystery" },
    { slug: "romance", name: "Romance" },
    { slug: "sci-fi", name: "Science Fiction" },
    { slug: "thriller", name: "Thriller" },
    { slug: "psychological", name: "Psychological" },
  ];

  for (const genre of genres) {
    await db.genre.upsert({
      where: { slug: genre.slug },
      update: { name: genre.name },
      create: genre,
    });
  }

  // Seed default moods from content model
  const moods = [
    { slug: "mind-bending", name: "Mind-Bending" },
    { slug: "feel-good", name: "Feel-Good" },
    { slug: "dark-gritty", name: "Dark & Gritty" },
    { slug: "emotional", name: "Emotional" },
    { slug: "funny", name: "Funny" },
    { slug: "tense", name: "Tense" },
    { slug: "light", name: "Lighthearted" },
    { slug: "inspirational", name: "Inspirational" },
  ];

  for (const mood of moods) {
    await db.mood.upsert({
      where: { slug: mood.slug },
      update: { name: mood.name },
      create: mood,
    });
  }

  // Seed default providers and allowed domains
  const providers = [
    {
      name: "Netflix",
      website: "https://www.netflix.com",
      domains: ["netflix.com"],
    },
    {
      name: "Prime Video",
      website: "https://www.primevideo.com",
      domains: ["primevideo.com", "amazon.com"],
    },
    {
      name: "Disney+ Hotstar",
      website: "https://www.hotstar.com",
      domains: ["hotstar.com"],
    },
    {
      name: "Crunchyroll",
      website: "https://www.crunchyroll.com",
      domains: ["crunchyroll.com"],
    },
    {
      name: "SonyLIV",
      website: "https://www.sonyliv.com",
      domains: ["sonyliv.com"],
    },
    {
      name: "JioCinema",
      website: "https://www.jiocinema.com",
      domains: ["jiocinema.com"],
    },
    {
      name: "Apple TV",
      website: "https://tv.apple.com",
      domains: ["apple.com", "tv.apple.com"],
    },
  ];

  for (const prov of providers) {
    const provider = await db.provider.upsert({
      where: { name: prov.name },
      update: { website: prov.website },
      create: { name: prov.name, website: prov.website },
    });

    for (const domain of prov.domains) {
      await db.providerDomain.upsert({
        where: { domain },
        update: { active: true },
        create: { providerId: provider.id, domain, active: true },
      });
    }
  }

  logger.info("Database seed completed successfully.");
}

main()
  .catch((e) => {
    logger.error("Seed error", {}, e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
