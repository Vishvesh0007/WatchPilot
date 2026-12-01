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

export class TmdbAdapter implements MetadataAdapter {
  readonly name = "tmdb";
  private baseUrl = "https://api.themoviedb.org/3";
  private imageBaseUrl = "https://image.tmdb.org/t/p";

  private get headers(): HeadersInit {
    return {
      Authorization: `Bearer ${env.TMDB_API_READ_TOKEN || ""}`,
      "Content-Type": "application/json",
    };
  }

  async fetchTrending(type?: MediaType, page: number = 1): Promise<NormalizedMedia[]> {
    if (!env.TMDB_API_READ_TOKEN) {
      logger.warn("TMDB_API_READ_TOKEN not configured; returning empty list");
      return [];
    }

    const cacheKey = `ext:tmdb:trending:${type ?? "all"}:${page}`;
    const cached = await cache.get<NormalizedMedia[]>(cacheKey);
    if (cached) return cached;

    const endpoint = type === "TV_SERIES" ? "trending/tv/week" : "trending/movie/week";
    const url = `${this.baseUrl}/${endpoint}?page=${page}`;

    try {
      const res = await fetch(url, { headers: this.headers, next: { revalidate: 3600 } });
      if (!res.ok) throw new Error(`TMDB responded with status ${res.status}`);
      const data = await res.json();

      const results = ((data.results || []).map((item: any) =>
        this.normalizeTmdbItem(item, type === "TV_SERIES" ? "TV_SERIES" : "MOVIE")
      )).filter(Boolean) as NormalizedMedia[];

      if (results.length > 0) {
        await cache.set(cacheKey, results, CACHE_TTLS.EXTERNAL_METADATA, true);
      }
      return results;
    } catch (err) {
      logger.error("Failed to fetch trending from TMDB", {}, err);
      return [];
    }
  }

  async search(query: string, type?: MediaType): Promise<NormalizedMedia[]> {
    if (!env.TMDB_API_READ_TOKEN) return [];

    const normQuery = query.trim().toLowerCase();
    if (!normQuery) return [];

    const cacheKey = `ext:tmdb:search:${type ?? "all"}:${normQuery}`;
    const cached = await cache.get<NormalizedMedia[]>(cacheKey);
    if (cached) return cached;

    const endpoint = type === "TV_SERIES" ? "search/tv" : "search/movie";
    const url = `${this.baseUrl}/${endpoint}?query=${encodeURIComponent(query)}&page=1`;

    try {
      const res = await fetch(url, { headers: this.headers });
      if (!res.ok) throw new Error(`TMDB responded with status ${res.status}`);
      const data = await res.json();

      const results = ((data.results || []).map((item: any) =>
        this.normalizeTmdbItem(item, type === "TV_SERIES" ? "TV_SERIES" : "MOVIE")
      )).filter(Boolean) as NormalizedMedia[];

      if (results.length > 0) {
        await cache.set(cacheKey, results, CACHE_TTLS.EXTERNAL_SEARCH, true);
      }
      return results;
    } catch (err) {
      logger.error("Failed to search TMDB", { query }, err);
      return [];
    }
  }

  async fetchById(externalId: string): Promise<NormalizedMedia | null> {
    if (!env.TMDB_API_READ_TOKEN) return null;

    const cacheKey = `ext:tmdb:item:${externalId}`;
    const cached = await cache.get<NormalizedMedia>(cacheKey);
    if (cached) return cached;

    const url = `${this.baseUrl}/movie/${externalId}?append_to_response=credits,watch/providers`;
    try {
      const res = await fetch(url, { headers: this.headers });
      if (!res.ok) return null;
      const data = await res.json();
      const normalized = this.normalizeTmdbItem(data, "MOVIE");
      if (normalized) {
        await cache.set(cacheKey, normalized, CACHE_TTLS.EXTERNAL_METADATA, true);
      }
      return normalized;
    } catch (err) {
      logger.error("Failed to fetch movie by ID from TMDB", { externalId }, err);
      return null;
    }
  }

  private normalizeTmdbItem(item: any, defaultType: MediaType): NormalizedMedia | null {
    try {
      const isMovie = defaultType === "MOVIE" || item.title !== undefined;
      const title = isMovie ? item.title : item.name;
      if (!title) return null;

      const rawDate = isMovie ? item.release_date : item.first_air_date;
      const releaseDate = rawDate && rawDate.length >= 4 ? rawDate : undefined;

      const raw = {
        type: defaultType,
        title,
        originalTitle: isMovie ? item.original_title : item.original_name,
        synopsis: item.overview || undefined,
        releaseDate,
        runtimeMinutes: item.runtime || undefined,
        originCountry: item.origin_country?.[0] || undefined,
        rating: typeof item.vote_average === "number" ? Math.round(item.vote_average * 10) / 10 : undefined,
        ratingCount: item.vote_count || 0,
        popularity: item.popularity || 0,
        posterUrl: item.poster_path ? `${this.imageBaseUrl}/w500${item.poster_path}` : undefined,
        backdropUrl: item.backdrop_path ? `${this.imageBaseUrl}/original${item.backdrop_path}` : undefined,
        externalIds: { tmdb: item.id },
        genres: (item.genres || []).map((g: any) => g.name || String(g)),
        languages: item.original_language
          ? [{ code: item.original_language, kind: "original" }]
          : [],
        credits: (item.credits?.cast || []).slice(0, 5).map((cast: any, idx: number) => ({
          name: cast.name,
          role: "actor",
          character: cast.character,
          position: idx,
        })),
        aliases: [],
        availability: [],
        source: "tmdb",
        sourceUpdatedAt: new Date().toISOString(),
      };

      const parsed = NormalizedMediaSchema.safeParse(raw);
      if (!parsed.success) {
        logger.warn("TMDB normalization schema mismatch", { errors: parsed.error.issues });
        return null;
      }
      return parsed.data;
    } catch {
      return null;
    }
  }
}

export const tmdbAdapter = new TmdbAdapter();
