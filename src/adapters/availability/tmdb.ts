import { AvailabilityAdapter, AvailabilityItem, AvailabilityType } from "./interface";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

export class TmdbAvailabilityAdapter implements AvailabilityAdapter {
  name = "TMDB Watch Providers";
  attribution = {
    text: "Availability powered by JustWatch via TMDB",
    url: "https://www.themoviedb.org",
  };

  async fetchAvailability(
    tmdbId: string,
    region: string = "IN"
  ): Promise<AvailabilityItem[]> {
    if (!env.TMDB_API_KEY) {
      logger.debug("TMDB_API_KEY is not configured; returning empty availability list");
      return [];
    }

    try {
      const url = `https://api.themoviedb.org/3/movie/${tmdbId}/watch/providers?api_key=${env.TMDB_API_KEY}`;
      const res = await fetch(url, { next: { revalidate: 3600 } });
      if (!res.ok) return [];

      const data = await res.json();
      const regionData = data.results?.[region.toUpperCase()];
      if (!regionData) return [];

      const items: AvailabilityItem[] = [];
      const now = new Date().toISOString();

      // Mapping flatrate -> SUBSCRIPTION
      if (Array.isArray(regionData.flatrate)) {
        for (const prov of regionData.flatrate) {
          items.push({
            provider: prov.provider_name,
            type: "SUBSCRIPTION",
            region: region.toUpperCase(),
            url: regionData.link || "https://www.themoviedb.org",
            source: "tmdb",
            lastCheckedAt: now,
          });
        }
      }

      // Mapping rent -> RENT
      if (Array.isArray(regionData.rent)) {
        for (const prov of regionData.rent) {
          items.push({
            provider: prov.provider_name,
            type: "RENT",
            region: region.toUpperCase(),
            url: regionData.link || "https://www.themoviedb.org",
            source: "tmdb",
            lastCheckedAt: now,
          });
        }
      }

      // Mapping buy -> BUY
      if (Array.isArray(regionData.buy)) {
        for (const prov of regionData.buy) {
          items.push({
            provider: prov.provider_name,
            type: "BUY",
            region: region.toUpperCase(),
            url: regionData.link || "https://www.themoviedb.org",
            source: "tmdb",
            lastCheckedAt: now,
          });
        }
      }

      // Mapping free / ads
      if (Array.isArray(regionData.free)) {
        for (const prov of regionData.free) {
          items.push({
            provider: prov.provider_name,
            type: "FREE",
            region: region.toUpperCase(),
            url: regionData.link || "https://www.themoviedb.org",
            source: "tmdb",
            lastCheckedAt: now,
          });
        }
      }

      if (Array.isArray(regionData.ads)) {
        for (const prov of regionData.ads) {
          items.push({
            provider: prov.provider_name,
            type: "ADS",
            region: region.toUpperCase(),
            url: regionData.link || "https://www.themoviedb.org",
            source: "tmdb",
            lastCheckedAt: now,
          });
        }
      }

      return items;
    } catch (err) {
      logger.warn("Failed to fetch TMDB watch providers", { tmdbId, region }, err);
      return [];
    }
  }
}

export const tmdbAvailabilityAdapter = new TmdbAvailabilityAdapter();
