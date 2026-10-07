import { MetadataRoute } from "next";
import { brand } from "@/config/brand";
import { getMediaList, getTaxonomies } from "@/modules/media/service";
import { db } from "@/lib/db";

export const revalidate = 86400; // 24 hours ISR

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = brand.baseUrl.replace(/\/+$/, "");
  const now = new Date();

  // 1. Static high-level routes
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/movies`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/series`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/anime`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/genres`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/moods`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/suggest`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
  ];

  // 2. Dynamic catalog titles
  let titleRoutes: MetadataRoute.Sitemap = [];
  try {
    const catalog = await getMediaList({ limit: 200 });
    titleRoutes = catalog.items.flatMap((item) => [
      {
        url: `${baseUrl}/title/${item.id}`,
        lastModified: item.releaseDate ? new Date(item.releaseDate) : now,
        changeFrequency: "weekly" as const,
        priority: 0.9,
      },
      {
        url: `${baseUrl}/title/${item.id}/similar`,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.7,
      },
    ]);
  } catch {
    // Graceful fallback
  }

  // 3. Taxonomies (Genres & Moods)
  let taxonomyRoutes: MetadataRoute.Sitemap = [];
  try {
    const taxonomies = await getTaxonomies();
    const genreRoutes = taxonomies.genres.map((g) => ({
      url: `${baseUrl}/genre/${g.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

    const moodRoutes = taxonomies.moods.map((m) => ({
      url: `${baseUrl}/mood/${m.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

    taxonomyRoutes = [...genreRoutes, ...moodRoutes];
  } catch {
    // Graceful fallback
  }

  // 4. Published Landing Pages
  let landingRoutes: MetadataRoute.Sitemap = [];
  try {
    const landingPages = await db.landingPage.findMany({
      where: { published: true },
    });
    landingRoutes = landingPages.map((lp) => ({
      url: `${baseUrl}/list/${lp.slug}`,
      lastModified: lp.updatedAt || now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));
  } catch {
    // Graceful fallback when DB is down
  }

  return [
    ...staticRoutes,
    ...titleRoutes,
    ...taxonomyRoutes,
    ...landingRoutes,
  ];
}
