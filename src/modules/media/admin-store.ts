import { cache } from "@/lib/cache";
import { fixtureAdapter } from "@/adapters/metadata/fixtures";

export interface OfflineAdminMediaRecord {
  id: string;
  type: string;
  title: string;
  originalTitle: string | null;
  synopsis: string | null;
  releaseDate: Date | null;
  runtimeMinutes: number | null;
  originCountry: string | null;
  rating: number | null;
  ratingCount: number;
  popularity: number;
  posterUrl: string | null;
  backdropUrl: string | null;
  trailerUrl: string | null;
  watchNowLink: string | null;
  downloadLink: string | null;
  torrentLink: string | null;
  hidden: boolean;
  lockedFields: string[];
  genres: string[];
  moods: string[];
  languages: string[];
  availability: {
    provider: string;
    type: string;
    region: string;
    url: string;
    price: number | null;
    currency: string | null;
  }[];
  updatedAt: string;
}

/**
 * Shared in-memory store for offline development and unit testing when PostgreSQL
 * is unreachable. Live PostgreSQL reads/writes always take priority when available.
 */
export const adminMediaStore = new Map<string, OfflineAdminMediaRecord>();

const COMMON_CACHE_REGIONS = ["IN", "US", "GB", "JP", "CA", "AU", "DE", "FR", "ALL"];

export async function invalidateMediaCache(mediaId: string): Promise<void> {
  await cache.del(`media:item:${mediaId}`);
  await Promise.all(
    COMMON_CACHE_REGIONS.map((region) => cache.del(`media:detail:${mediaId}:${region}`))
  );
}

/**
 * Resolves a fixture media record by exact fixture index or title-slug match
 * without blindly defaulting unknown IDs.
 */
export function findExactFixtureMediaById(id: string): OfflineAdminMediaRecord | null {
  const all = fixtureAdapter.loadAll();
  if (id.startsWith("fixture-")) {
    const idx = parseInt(id.replace("fixture-", "").replace("search-", ""), 10);
    const match = !Number.isNaN(idx) && idx >= 0 ? all[idx] : undefined;
    if (match) {
      return fixtureToRecord(id, match);
    }
  }

  const cleanId = id.toLowerCase();
  const match = all.find((f) => {
    const titleLower = f.title.toLowerCase();
    const slug = titleLower.replace(/[^a-z0-9]+/g, "-");
    return (
      cleanId === titleLower ||
      cleanId === slug ||
      cleanId.includes(slug) ||
      slug.includes(cleanId)
    );
  });

  return match ? fixtureToRecord(id, match) : null;
}

function fixtureToRecord(
  id: string,
  match: ReturnType<typeof fixtureAdapter.loadAll>[number]
): OfflineAdminMediaRecord {
  return {
    id,
    type: match.type,
    title: match.title,
    originalTitle: match.originalTitle ?? null,
    synopsis: match.synopsis ?? null,
    releaseDate: match.releaseDate ? new Date(match.releaseDate) : null,
    runtimeMinutes: match.runtimeMinutes ?? null,
    originCountry: match.originCountry ?? null,
    rating: match.rating ?? null,
    ratingCount: match.ratingCount,
    popularity: match.popularity,
    posterUrl: match.posterUrl ?? null,
    backdropUrl: match.backdropUrl ?? null,
    trailerUrl: match.trailerUrl ?? null,
    watchNowLink: null,
    downloadLink: null,
    torrentLink: null,
    hidden: false,
    lockedFields: [],
    genres: match.genres,
    moods: [],
    languages: match.languages.map((l) => l.code),
    availability: match.availability.map((av) => ({
      provider: av.provider,
      type: av.type,
      region: av.region,
      url: av.url,
      price: av.price ?? null,
      currency: av.currency ?? null,
    })),
    updatedAt: new Date().toISOString(),
  };
}
