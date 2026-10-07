import { db } from "../../src/lib/db";
import { logger } from "../../src/lib/logger";
import { fixtureAdapter } from "../../src/adapters/metadata/fixtures";
import { importMediaItem } from "../../src/modules/media/import";

async function main() {
  logger.info("Initializing database seed...");

  // 1. Seed default genres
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

  // 2. Seed default moods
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

  // 3. Seed default legal providers and allowlist domains
  const providers = [
    { name: "Netflix", website: "https://www.netflix.com", domains: ["netflix.com"] },
    { name: "Prime Video", website: "https://www.primevideo.com", domains: ["primevideo.com", "amazon.com"] },
    { name: "Disney+ Hotstar", website: "https://www.hotstar.com", domains: ["hotstar.com"] },
    { name: "Crunchyroll", website: "https://www.crunchyroll.com", domains: ["crunchyroll.com"] },
    { name: "SonyLIV", website: "https://www.sonyliv.com", domains: ["sonyliv.com"] },
    { name: "JioCinema", website: "https://www.jiocinema.com", domains: ["jiocinema.com"] },
    { name: "Apple TV", website: "https://tv.apple.com", domains: ["apple.com", "tv.apple.com"] },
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

  // 4. Seed verified catalog items
  const catalogItems = fixtureAdapter.loadAll();
  logger.info(`Seeding ${catalogItems.length} verified catalog titles...`);

  for (const item of catalogItems) {
    try {
      await importMediaItem(item);
    } catch (err) {
      logger.warn(`Failed to seed title: ${item.title}`, {}, err);
    }
  }

  // 5. Seed default site settings (AI finder enabled)
  await db.siteSetting.upsert({
    where: { key: "ai_finder_enabled" },
    update: {},
    create: {
      key: "ai_finder_enabled",
      value: true,
    },
  });

  logger.info("Database seed completed successfully.");
}


main()
  .catch((e) => {
    logger.error("Seed execution failed", {}, e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
