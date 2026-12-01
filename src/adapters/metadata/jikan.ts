import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { cache } from "@/lib/cache";
import { CACHE_TTLS } from "@/lib/cache-config";
import {
  MetadataAdapter,
  NormalizedMedia,
  NormalizedMediaSchema,
  MediaType,
} from "./interface";

export class JikanAdapter implements MetadataAdapter {
  readonly name = "jikan";
  private baseUrl = env.JIKAN_BASE_URL || "https://api.jikan.moe/v4";

  async fetchTrending(type?: MediaType, page: number = 1): Promise<NormalizedMedia[]> {
    const cacheKey = `ext:jikan:trending:${type ?? "all"}:${page}`;
    const cached = await cache.get<NormalizedMedia[]>(cacheKey);
    if (cached) return cached;

    const url = `${this.baseUrl}/top/anime?page=${page}&limit=25`;

    try {
      const res = await fetch(url, { next: { revalidate: 3600 } });
      if (!res.ok) throw new Error(`Jikan responded with status ${res.status}`);
      const data = await res.json();

      const results = ((data.data || []).map((item: any) =>
        this.normalizeJikanItem(item)
      )).filter(Boolean) as NormalizedMedia[];

      if (results.length > 0) {
        await cache.set(cacheKey, results, CACHE_TTLS.EXTERNAL_METADATA, true);
      }
      return results;
    } catch (err) {
      logger.error("Failed to fetch trending from Jikan", {}, err);
      return [];
    }
  }

  async search(query: string): Promise<NormalizedMedia[]> {
    const normQuery = query.trim().toLowerCase();
    if (!normQuery) return [];

    const cacheKey = `ext:jikan:search:${normQuery}`;
    const cached = await cache.get<NormalizedMedia[]>(cacheKey);
    if (cached) return cached;

    const url = `${this.baseUrl}/anime?q=${encodeURIComponent(query)}&limit=15`;

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Jikan responded with status ${res.status}`);
      const data = await res.json();

      const results = ((data.data || []).map((item: any) =>
        this.normalizeJikanItem(item)
      )).filter(Boolean) as NormalizedMedia[];

      if (results.length > 0) {
        await cache.set(cacheKey, results, CACHE_TTLS.EXTERNAL_SEARCH, true);
      }
      return results;
    } catch (err) {
      logger.error("Failed to search Jikan", { query }, err);
      return [];
    }
  }

  async fetchById(externalId: string): Promise<NormalizedMedia | null> {
    const cacheKey = `ext:jikan:item:${externalId}`;
    const cached = await cache.get<NormalizedMedia>(cacheKey);
    if (cached) return cached;

    const url = `${this.baseUrl}/anime/${externalId}/full`;

    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const normalized = this.normalizeJikanItem(data.data);
      if (normalized) {
        await cache.set(cacheKey, normalized, CACHE_TTLS.EXTERNAL_METADATA, true);
      }
      return normalized;
    } catch (err) {
      logger.error("Failed to fetch anime by ID from Jikan", { externalId }, err);
      return null;
    }
  }

  private normalizeJikanItem(item: any): NormalizedMedia | null {
    try {
      if (!item || !item.title) return null;

      const isMovie = item.type === "Movie";
      const type: MediaType = isMovie ? "ANIME_MOVIE" : "ANIME_SERIES";

      const raw = {
        type,
        title: item.title,
        originalTitle: item.title_japanese || item.title_english || undefined,
        synopsis: item.synopsis || undefined,
        releaseDate: item.aired?.from ? item.aired.from.split("T")[0] : undefined,
        runtimeMinutes: this.parseDuration(item.duration),
        originCountry: "JP",
        rating: typeof item.score === "number" ? Math.round(item.score * 10) / 10 : undefined,
        ratingCount: item.scored_by || 0,
        popularity: item.members || 0,
        posterUrl: item.images?.webp?.large_image_url || item.images?.jpg?.large_image_url || undefined,
        trailerUrl: item.trailer?.url || undefined,
        externalIds: { mal: item.mal_id },
        genres: (item.genres || []).map((g: any) => g.name),
        languages: [{ code: "ja", kind: "original" }, { code: "en", kind: "dub" }],
        credits: (item.studios || []).map((studio: any, idx: number) => ({
          name: studio.name,
          role: "studio",
          position: idx,
        })),
        aliases: (item.titles || []).map((t: any) => ({ alias: t.title, locale: t.type })),
        availability: [],
        source: "jikan",
        sourceUpdatedAt: new Date().toISOString(),
      };

      const parsed = NormalizedMediaSchema.safeParse(raw);
      if (!parsed.success) {
        logger.warn("Jikan normalization schema mismatch", { errors: parsed.error.issues });
        return null;
      }
      return parsed.data;
    } catch {
      return null;
    }
  }

  private parseDuration(duration?: string): number | undefined {
    if (!duration) return undefined;
    const matchHr = duration.match(/(\d+)\s*hr/i);
    const matchMin = duration.match(/(\d+)\s*min/i);
    let total = 0;
    if (matchHr) total += parseInt(matchHr[1], 10) * 60;
    if (matchMin) total += parseInt(matchMin[1], 10);
    return total > 0 ? total : undefined;
  }
}

export const jikanAdapter = new JikanAdapter();
