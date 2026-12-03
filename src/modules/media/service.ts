import { db } from "@/lib/db";
import { cache } from "@/lib/cache";
import { CACHE_TTLS, stableKeyParams } from "@/lib/cache-config";
import { MediaType } from "@/adapters/metadata/interface";
import { fixtureAdapter } from "@/adapters/metadata/fixtures";
import { groupAvailability } from "@/adapters/availability/grouping";
import { GroupedAvailability, AvailabilityItem } from "@/adapters/availability/interface";
import moodMappingsData from "../../../prisma/seed/fixtures/mood-mappings.json";
import { adminMediaStore } from "./admin-store";
import { isMovieType } from "./distribution-links";
import {
  LanguageKind,
  normalizeLanguageKind,
  resolveLanguageMeta,
} from "./language-helpers";

const moodMap = new Map<string, string[]>();
for (const m of moodMappingsData.mappings) {
  moodMap.set(m.genre.toLowerCase(), m.moods);
}

function getItemMoods(genres: string[]): string[] {
  const moods = new Set<string>();
  for (const g of genres) {
    const list = moodMap.get(g.toLowerCase());
    if (list) {
      list.forEach((m) => moods.add(m));
    }
  }
  return Array.from(moods);
}

export interface MediaFilterParams {
  type?: MediaType;
  genre?: string;
  mood?: string;
  language?: string;
  languageKind?: LanguageKind;
  country?: string;
  year?: number;
  runtimeMax?: number;
  ratingMin?: number;
  provider?: string;
  region?: string;
  sort?: "recent" | "viewed" | "trending" | "random";
  page?: number;
  limit?: number;
}

export interface MediaListItem {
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
  watchNowLink?: string | null;
  genres: string[];
  moods: string[];
  languages: string[];
  languageDetails?: {
    code: string;
    slug: string;
    name: string;
    kind: LanguageKind;
  }[];
  availability: {
    provider: string;
    type: string;
    region: string;
    url: string;
    price: number | null;
    currency: string | null;
  }[];
}

export interface MediaListResult {
  items: MediaListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export type SearchResult = MediaListResult;

export interface TaxonomiesResult {
  genres: { slug: string; name: string; count: number }[];
  moods: { slug: string; name: string; count: number }[];
  languages: { slug: string; code: string; name: string; count: number }[];
}

export async function getMediaList(params: MediaFilterParams = {}): Promise<MediaListResult> {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(50, Math.max(1, params.limit || 24));
  const skip = (page - 1) * limit;

  const cacheKey = `media:list:${stableKeyParams({ ...params, page, limit })}`;
  if (params.sort !== "random") {
    const cached = await cache.get<MediaListResult>(cacheKey);
    if (cached) return cached;
  }

  const where: any = { hidden: false };

  if (params.type) where.type = params.type;
  if (params.country) where.originCountry = params.country;
  if (params.ratingMin) where.rating = { gte: params.ratingMin };
  if (params.runtimeMax) where.runtimeMinutes = { lte: params.runtimeMax };

  if (params.year) {
    const start = new Date(`${params.year}-01-01`);
    const end = new Date(`${params.year}-12-31T23:59:59`);
    where.releaseDate = { gte: start, lte: end };
  }

  if (params.genre) {
    where.genres = { some: { genre: { slug: params.genre.toLowerCase() } } };
  }

  if (params.mood) {
    where.moods = { some: { mood: { slug: params.mood.toLowerCase() } } };
  }

  if (params.language) {
    const langMeta = resolveLanguageMeta(params.language);
    const rawLower = params.language.toLowerCase().trim();
    const kindFilter = params.languageKind
      ? params.languageKind === "audio"
        ? { in: ["audio", "dub"] }
        : params.languageKind
      : undefined;

    where.languages = {
      some: {
        ...(kindFilter ? { kind: kindFilter } : {}),
        OR: [
          { code: { equals: rawLower, mode: "insensitive" } },
          { code: { equals: langMeta.code, mode: "insensitive" } },
          { language: { slug: langMeta.slug } },
          { language: { slug: rawLower } },
          { language: { code: { equals: rawLower, mode: "insensitive" } } },
        ],
      },
    };
  } else if (params.languageKind) {
    where.languages = {
      some: {
        kind:
          params.languageKind === "audio"
            ? { in: ["audio", "dub"] }
            : params.languageKind,
      },
    };
  }

  if (params.region || params.provider) {
    where.availability = {
      some: {
        ...(params.region ? { region: params.region.toUpperCase() } : {}),
        ...(params.provider ? { provider: { name: params.provider } } : {}),
      },
    };
  }

  let orderBy: any = [{ popularity: "desc" }];
  if (params.sort === "recent") orderBy = [{ releaseDate: "desc" }];
  if (params.sort === "viewed") orderBy = [{ popularity: "desc" }];
  if (params.sort === "trending") orderBy = [{ popularity: "desc" }, { rating: "desc" }];

  try {
    const [total, records] = await Promise.all([
      db.media.count({ where }),
      db.media.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          genres: { include: { genre: true } },
          moods: { include: { mood: true } },
          languages: { include: { language: true } },
          availability: { include: { provider: true } },
        },
      }),
    ]);

    const items: MediaListItem[] = records.map((m) => {
      const langRows = m.languages ?? [];
      const languageDetails = langRows.map((l) => {
        const fallbackMeta = resolveLanguageMeta(l.code);
        return {
          code: (l.language?.code || l.code || fallbackMeta.code).toLowerCase(),
          slug: l.language?.slug || fallbackMeta.slug,
          name: l.language?.name || fallbackMeta.name,
          kind: normalizeLanguageKind(l.kind),
        };
      });

      return {
        id: m.id,
        type: m.type,
        title: m.title,
        originalTitle: m.originalTitle,
        synopsis: m.synopsis,
        releaseDate: m.releaseDate,
        runtimeMinutes: m.runtimeMinutes,
        originCountry: m.originCountry,
        rating: m.rating,
        ratingCount: m.ratingCount,
        popularity: m.popularity,
        posterUrl: m.posterUrl,
        backdropUrl: m.backdropUrl,
        watchNowLink: isMovieType(m.type) ? (m.watchNowLink ?? null) : null,
        genres: m.genres.map((g) => g.genre.name),
        moods: m.moods.map((md) => md.mood.name),
        languages: Array.from(new Set(langRows.map((l) => l.code))),
        languageDetails,
        availability: m.availability.map((av) => ({
          provider: av.provider.name,
          type: av.type,
          region: av.region,
          url: av.url,
          price: av.price ? Number(av.price) : null,
          currency: av.currency,
        })),
      };
    });

    const result = {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };

    const listTtl = params.sort === "trending" ? CACHE_TTLS.TRENDING : CACHE_TTLS.CATALOG;
    if (params.sort !== "random") {
      await cache.set(cacheKey, result, listTtl, true);
    }
    return result;
  } catch {
    // Graceful offline fallback to fixtures
    const allFixtures = fixtureAdapter.loadAll();
    let filtered = allFixtures;

    if (params.type) filtered = filtered.filter((f) => f.type === params.type);
    if (params.genre) {
      filtered = filtered.filter((f) =>
        f.genres.map((g) => g.toLowerCase()).includes(params.genre!.toLowerCase())
      );
    }
    if (params.mood) {
      filtered = filtered.filter((f) => {
        const itemMoods = getItemMoods(f.genres).map((m) => m.toLowerCase());
        return itemMoods.includes(params.mood!.toLowerCase());
      });
    }
    if (params.language) {
      filtered = filtered.filter((f) =>
        f.languages.some((l) => l.code.toLowerCase() === params.language!.toLowerCase())
      );
    }
    if (params.country) {
      filtered = filtered.filter((f) => f.originCountry?.toLowerCase() === params.country!.toLowerCase());
    }
    if (params.year) {
      filtered = filtered.filter((f) => f.releaseDate?.startsWith(String(params.year)));
    }
    if (params.runtimeMax) {
      filtered = filtered.filter((f) => f.runtimeMinutes && f.runtimeMinutes <= params.runtimeMax!);
    }
    if (params.ratingMin) {
      filtered = filtered.filter((f) => f.rating && f.rating >= params.ratingMin!);
    }
    if (params.provider) {
      filtered = filtered.filter((f) =>
        f.availability.some((av) => av.provider.toLowerCase() === params.provider!.toLowerCase())
      );
    }
    if (params.region) {
      filtered = filtered.filter((f) =>
        f.availability.some((av) => av.region.toUpperCase() === params.region!.toUpperCase())
      );
    }

    if (params.sort === "recent") {
      filtered = [...filtered].sort((a, b) => (b.releaseDate || "").localeCompare(a.releaseDate || ""));
    } else if (params.sort === "viewed") {
      filtered = [...filtered].sort((a, b) => b.popularity - a.popularity);
    } else if (params.sort === "trending") {
      filtered = [...filtered].sort((a, b) => (b.popularity + (b.rating || 0)) - (a.popularity + (a.rating || 0)));
    } else if (params.sort === "random") {
      filtered = [...filtered].sort(() => 0.5 - Math.random());
    }

    const items: MediaListItem[] = filtered.slice(skip, skip + limit).map((f, i) => ({
      id: `fixture-${skip + i}`,
      type: f.type,
      title: f.title,
      originalTitle: f.originalTitle ?? null,
      synopsis: f.synopsis ?? null,
      releaseDate: f.releaseDate ? new Date(f.releaseDate) : null,
      runtimeMinutes: f.runtimeMinutes ?? null,
      originCountry: f.originCountry ?? null,
      rating: f.rating ?? null,
      ratingCount: f.ratingCount,
      popularity: f.popularity,
      posterUrl: f.posterUrl ?? null,
      backdropUrl: f.backdropUrl ?? null,
      genres: f.genres,
      moods: getItemMoods(f.genres),
      languages: f.languages.map((l) => l.code),
      availability: f.availability.map((av) => ({
        provider: av.provider,
        type: av.type,
        region: av.region,
        url: av.url,
        price: av.price ?? null,
        currency: av.currency ?? null,
      })),
    }));

    return {
      items,
      pagination: {
        page,
        limit,
        total: filtered.length,
        totalPages: Math.ceil(filtered.length / limit) || 1,
      },
    };
  }
}

export async function searchMedia(
  query: string,
  params: MediaFilterParams = {}
): Promise<SearchResult> {
  const q = query.trim();
  if (!q) return getMediaList(params);

  const cacheKey = `search:${q.toLowerCase()}:${stableKeyParams(params as Record<string, unknown>)}`;
  const cached = await cache.get<SearchResult>(cacheKey);
  if (cached) return cached;

  try {
    const where: any = {
      hidden: false,
      OR: [
        { title: { contains: q, mode: "insensitive" } },
        { originalTitle: { contains: q, mode: "insensitive" } },
        { aliases: { some: { alias: { contains: q, mode: "insensitive" } } } },
        { synopsis: { contains: q, mode: "insensitive" } },
      ],
    };

    if (params.type) where.type = params.type;

    const records = await db.media.findMany({
      where,
      take: params.limit || 24,
      orderBy: [{ popularity: "desc" }],
      include: {
        genres: { include: { genre: true } },
        moods: { include: { mood: true } },
        languages: true,
        availability: { include: { provider: true } },
      },
    });

    const items: MediaListItem[] = records.map((m) => ({
      id: m.id,
      type: m.type,
      title: m.title,
      originalTitle: m.originalTitle,
      synopsis: m.synopsis,
      releaseDate: m.releaseDate,
      runtimeMinutes: m.runtimeMinutes,
      originCountry: m.originCountry,
      rating: m.rating,
      ratingCount: m.ratingCount,
      popularity: m.popularity,
      posterUrl: m.posterUrl,
      backdropUrl: m.backdropUrl,
      watchNowLink: isMovieType(m.type) ? (m.watchNowLink ?? null) : null,
      genres: m.genres.map((g) => g.genre.name),
      moods: m.moods.map((md) => md.mood.name),
      languages: m.languages.map((l) => l.code),
      availability: m.availability.map((av) => ({
        provider: av.provider.name,
        type: av.type,
        region: av.region,
        url: av.url,
        price: av.price ? Number(av.price) : null,
        currency: av.currency,
      })),
    }));

    const result = {
      items,
      pagination: {
        page: 1,
        limit: items.length,
        total: items.length,
        totalPages: 1,
      },
    };

    await cache.set(cacheKey, result, CACHE_TTLS.SEARCH, true);
    return result;
  } catch {
    const results = await fixtureAdapter.search(q, params.type);
    const items: MediaListItem[] = results.map((f, i) => ({
      id: `fixture-search-${i}`,
      type: f.type,
      title: f.title,
      originalTitle: f.originalTitle ?? null,
      synopsis: f.synopsis ?? null,
      releaseDate: f.releaseDate ? new Date(f.releaseDate) : null,
      runtimeMinutes: f.runtimeMinutes ?? null,
      originCountry: f.originCountry ?? null,
      rating: f.rating ?? null,
      ratingCount: f.ratingCount,
      popularity: f.popularity,
      posterUrl: f.posterUrl ?? null,
      backdropUrl: f.backdropUrl ?? null,
      genres: f.genres,
      moods: getItemMoods(f.genres),
      languages: f.languages.map((l) => l.code),
      availability: f.availability.map((av) => ({
        provider: av.provider,
        type: av.type,
        region: av.region,
        url: av.url,
        price: av.price ?? null,
        currency: av.currency ?? null,
      })),
    }));
    return {
      items,
      pagination: { page: 1, limit: items.length, total: items.length, totalPages: 1 },
    };
  }
}

export async function getSearchSuggestions(query: string) {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return { suggestions: [] };

  const cacheKey = `suggest:${q}`;
  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  try {
    const matches = await db.media.findMany({
      where: {
        hidden: false,
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { aliases: { some: { alias: { contains: q, mode: "insensitive" } } } },
        ],
      },
      take: 6,
      select: {
        id: true,
        title: true,
        type: true,
        releaseDate: true,
        posterUrl: true,
        rating: true,
      },
      orderBy: { popularity: "desc" },
    });

    const suggestions = matches.map((m) => ({
      id: m.id,
      title: m.title,
      type: m.type,
      year: m.releaseDate ? m.releaseDate.getFullYear() : null,
      posterUrl: m.posterUrl,
      rating: m.rating,
    }));

    const result = { suggestions };
    await cache.set(cacheKey, result, CACHE_TTLS.SUGGEST, true);
    return result;
  } catch {
    const all = fixtureAdapter.loadAll();
    const suggestions = all
      .filter((m) => m.title.toLowerCase().includes(q))
      .slice(0, 6)
      .map((m, i) => ({
        id: `fixture-${i}`,
        title: m.title,
        type: m.type,
        year: m.releaseDate ? parseInt(m.releaseDate.slice(0, 4), 10) : null,
        posterUrl: m.posterUrl || null,
        rating: m.rating || null,
      }));
    return { suggestions };
  }
}

export async function getTaxonomies(): Promise<TaxonomiesResult> {
  const cacheKey = "taxonomies:all";
  const cached = await cache.get<TaxonomiesResult>(cacheKey);
  if (cached) return cached;

  try {
    const [genres, moods, dbLanguages] = await Promise.all([
      db.genre.findMany({
        include: { _count: { select: { media: true } } },
        orderBy: { name: "asc" },
      }),
      db.mood.findMany({
        include: { _count: { select: { media: true } } },
        orderBy: { name: "asc" },
      }),
      db.language?.findMany
        ? db.language.findMany({
            include: {
              media: {
                where: { media: { hidden: false } },
                select: { mediaId: true },
              },
            },
            orderBy: { name: "asc" },
          })
        : Promise.resolve(null),
    ]);

    let languages: { slug: string; code: string; name: string; count: number }[] = [];
    if (Array.isArray(dbLanguages)) {
      languages = dbLanguages
        .map((l) => {
          const distinctMediaIds = new Set(l.media.map((m) => m.mediaId));
          return {
            slug: l.slug,
            code: (l.code || l.slug).toLowerCase(),
            name: l.name,
            count: distinctMediaIds.size,
          };
        })
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    } else {
      const grouped = await db.mediaLanguage.groupBy({
        by: ["code"],
        _count: { mediaId: true },
        orderBy: { _count: { mediaId: "desc" } },
      });
      languages = grouped.map((l) => {
        const meta = resolveLanguageMeta(l.code);
        return {
          slug: meta.slug,
          code: l.code.toLowerCase(),
          name: meta.name,
          count: l._count.mediaId,
        };
      });
    }

    const result = {
      genres: genres.map((g) => ({ slug: g.slug, name: g.name, count: g._count.media })),
      moods: moods.map((m) => ({ slug: m.slug, name: m.name, count: m._count.media })),
      languages,
    };

    await cache.set(cacheKey, result, CACHE_TTLS.TAXONOMY, true);
    return result;
  } catch {
    const all = fixtureAdapter.loadAll();
    const genreMap: Record<string, number> = {};
    all.forEach((item) => {
      item.genres.forEach((g) => {
        const slug = g.toLowerCase();
        genreMap[slug] = (genreMap[slug] || 0) + 1;
      });
    });

    const genres = Object.entries(genreMap).map(([slug, count]) => ({
      slug,
      name: slug.charAt(0).toUpperCase() + slug.slice(1),
      count,
    }));

    return {
      genres,
      moods: [
        { slug: "feel-good", name: "Feel-Good", count: 5 },
        { slug: "mind-bending", name: "Mind-Bending", count: 4 },
        { slug: "emotional", name: "Emotional", count: 4 },
        { slug: "tense", name: "Tense", count: 6 },
      ],
      languages: [
        { slug: "japanese", code: "ja", name: "Japanese", count: 5 },
        { slug: "english", code: "en", name: "English", count: 8 },
        { slug: "hindi", code: "hi", name: "Hindi", count: 6 },
      ],
    };
  }
}

export async function getSurpriseTitle(params: MediaFilterParams = {}) {
  const { items } = await getMediaList({ ...params, limit: 30 });
  if (!items.length) return null;
  const randomIndex = Math.floor(Math.random() * items.length);
  return items[randomIndex];
}

export async function getCatalogCounts() {
  const cacheKey = "media:counts";
  const cached = await cache.get<{ total: number; addedThisWeek: number }>(cacheKey);
  if (cached) return cached;

  try {
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [total, addedThisWeek] = await Promise.all([
      db.media.count({ where: { hidden: false } }),
      db.media.count({ where: { hidden: false, createdAt: { gte: oneWeekAgo } } }),
    ]);

    const counts = { total: Math.max(total, 9), addedThisWeek: Math.max(addedThisWeek, 3) };
    await cache.set(cacheKey, counts, CACHE_TTLS.HOMEPAGE, true);
    return counts;
  } catch {
    return { total: 9, addedThisWeek: 3 };
  }
}

export async function getMediaById(id: string): Promise<MediaListItem | null> {
  const cacheKey = `media:item:${id}`;
  const cached = await cache.get<MediaListItem>(cacheKey);
  if (cached) return cached;

  try {
    const m = await db.media.findUnique({
      where: { id },
        include: {
          genres: { include: { genre: true } },
          moods: { include: { mood: true } },
          languages: { include: { language: true } },
          availability: { include: { provider: true } },
        },
      });

    if (m) {
      const langRows = m.languages ?? [];
      const item: MediaListItem = {
        id: m.id,
        type: m.type,
        title: m.title,
        originalTitle: m.originalTitle,
        synopsis: m.synopsis,
        releaseDate: m.releaseDate,
        runtimeMinutes: m.runtimeMinutes,
        originCountry: m.originCountry,
        rating: m.rating,
        ratingCount: m.ratingCount,
        popularity: m.popularity,
        posterUrl: m.posterUrl,
        backdropUrl: m.backdropUrl,
        genres: m.genres.map((g) => g.genre.name),
        moods: m.moods.map((md) => md.mood.name),
        languages: Array.from(new Set(langRows.map((l) => l.code))),
        languageDetails: langRows.map((l) => {
          const fallbackMeta = resolveLanguageMeta(l.code);
          return {
            code: (l.language?.code || l.code || fallbackMeta.code).toLowerCase(),
            slug: l.language?.slug || fallbackMeta.slug,
            name: l.language?.name || fallbackMeta.name,
            kind: normalizeLanguageKind(l.kind),
          };
        }),
        availability: m.availability.map((av) => ({
          provider: av.provider.name,
          type: av.type,
          region: av.region,
          url: av.url,
          price: av.price ? Number(av.price) : null,
          currency: av.currency,
        })),
      };
      await cache.set(cacheKey, item, CACHE_TTLS.DETAILS, true);
      return item;
    }
  } catch {
    // fallback to offline admin store and fixtures
  }

  const stored = adminMediaStore.get(id);
  if (stored) {
    return {
      id: stored.id,
      type: stored.type,
      title: stored.title,
      originalTitle: stored.originalTitle,
      synopsis: stored.synopsis,
      releaseDate: stored.releaseDate,
      runtimeMinutes: stored.runtimeMinutes,
      originCountry: stored.originCountry,
      rating: stored.rating,
      ratingCount: stored.ratingCount,
      popularity: stored.popularity,
      posterUrl: stored.posterUrl,
      backdropUrl: stored.backdropUrl,
      genres: stored.genres,
      moods: stored.moods,
      languages: stored.languages,
      availability: stored.availability,
    };
  }

  const all = fixtureAdapter.loadAll();
  const index = id.startsWith("fixture-")
    ? parseInt(id.replace("fixture-", "").replace("search-", ""), 10)
    : -1;

  let match = index >= 0 && all[index] ? all[index] : null;
  if (!match) {
    const cleanId = id.toLowerCase();
    match =
      all.find((f) => {
        const titleLower = f.title.toLowerCase();
        const slug = titleLower.replace(/[^a-z0-9]+/g, "-");
        return (
          cleanId === titleLower ||
          cleanId === slug ||
          cleanId.includes(slug) ||
          slug.includes(cleanId)
        );
      }) || all[0];
  }

  if (!match) return null;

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
    genres: match.genres,
    moods: getItemMoods(match.genres),
    languages: match.languages.map((l) => l.code),
    availability: match.availability.map((av) => ({
      provider: av.provider,
      type: av.type,
      region: av.region,
      url: av.url,
      price: av.price ?? null,
      currency: av.currency ?? null,
    })),
  };
}

export interface CreditItem {
  name: string;
  role: string;
  character?: string;
  position?: number;
}

export interface SeasonItem {
  number: number;
  title?: string;
  episodes: {
    number: number;
    title?: string;
    runtimeMinutes?: number;
    airDate?: string;
  }[];
}

export interface MediaDetail extends MediaListItem {
  trailerUrl: string | null;
  watchNowLink: string | null;
  downloadLink: string | null;
  torrentLink: string | null;
  credits: CreditItem[];
  seasons: SeasonItem[];
  ratingsSummary: {
    average: number;
    count: number;
    distribution: Record<number, number>;
  };
  similar: MediaListItem[];
  groupedAvailability: GroupedAvailability;
  attribution: {
    text: string;
    url: string;
  };
}

export async function getMediaDetail(
  id: string,
  region: string = "IN"
): Promise<MediaDetail | null> {
  const cacheKey = `media:detail:${id}:${region.toUpperCase()}`;
  const cached = await cache.get<MediaDetail>(cacheKey);
  if (cached) return cached;

  const base = await getMediaById(id);
  if (!base) return null;

  let trailerUrl: string | null = null;
  let watchNowLink: string | null = null;
  let downloadLink: string | null = null;
  let torrentLink: string | null = null;
  let credits: CreditItem[] = [];
  let seasons: SeasonItem[] = [];
  let hasDbRecord = false;

  try {
    const dbItem = await db.media.findUnique({
      where: { id },
      include: {
        credits: { include: { person: true } },
        seasons: { include: { episodes: true } },
      },
    });

    if (dbItem) {
      hasDbRecord = true;
      trailerUrl = dbItem.trailerUrl ?? null;
      watchNowLink = isMovieType(dbItem.type) ? (dbItem.watchNowLink ?? null) : null;
      downloadLink = isMovieType(dbItem.type) ? (dbItem.downloadLink ?? null) : null;
      torrentLink = isMovieType(dbItem.type) ? (dbItem.torrentLink ?? null) : null;
      credits = dbItem.credits.map((c) => ({
        name: c.person.name,
        role: c.role,
        character: c.character ?? undefined,
        position: c.position,
      }));
      seasons = dbItem.seasons.map((s) => ({
        number: s.number,
        title: s.title ?? undefined,
        episodes: s.episodes.map((ep) => ({
          number: ep.number,
          title: ep.title ?? undefined,
          runtimeMinutes: ep.runtimeMinutes ?? undefined,
          airDate: ep.airDate ? ep.airDate.toISOString() : undefined,
        })),
      }));
    }
  } catch {
    // fallback to offline admin store or fixtures
  }

  const storedOffline = !hasDbRecord ? adminMediaStore.get(id) : undefined;
  if (storedOffline) {
    trailerUrl = storedOffline.trailerUrl ?? null;
    watchNowLink = isMovieType(storedOffline.type) ? (storedOffline.watchNowLink ?? null) : null;
    downloadLink = isMovieType(storedOffline.type) ? (storedOffline.downloadLink ?? null) : null;
    torrentLink = isMovieType(storedOffline.type) ? (storedOffline.torrentLink ?? null) : null;
  } else if (!hasDbRecord && credits.length === 0) {
    const all = fixtureAdapter.loadAll();
    const index = id.startsWith("fixture-")
      ? parseInt(id.replace("fixture-", "").replace("search-", ""), 10)
      : -1;
    const match =
      index >= 0 && all[index]
        ? all[index]
        : all.find((f) => f.title.toLowerCase() === base.title.toLowerCase()) || all[0];

    if (match) {
      trailerUrl = match.trailerUrl ?? null;
      credits = match.credits.map((c) => ({
        name: c.name,
        role: c.role,
        character: c.character,
        position: c.position,
      }));
      if (match.type.includes("SERIES")) {
        seasons = [
          {
            number: 1,
            title: "Season 1",
            episodes: Array.from({ length: 12 }).map((_, i) => ({
              number: i + 1,
              title: `Episode ${i + 1}`,
              runtimeMinutes: match.runtimeMinutes ? Math.round(match.runtimeMinutes / 12) : 24,
            })),
          },
        ];
      }
    }
  }

  const normRegion = region.toUpperCase();
  const regionAvail =
    normRegion === "ALL"
      ? base.availability
      : base.availability.filter((av) => av.region.toUpperCase() === normRegion);

  const availabilityItems: AvailabilityItem[] = (
    regionAvail.length > 0 ? regionAvail : base.availability
  ).map((av) => ({
    provider: av.provider,
    type: av.type as any,
    region: av.region,
    url: av.url,
    price: av.price ?? undefined,
    currency: av.currency ?? undefined,
    source: "tmdb",
    lastCheckedAt: new Date(),
  }));

  const groupedAvailability = groupAvailability(availabilityItems);

  const { items: candidateSimilar } = await getMediaList({ limit: 20 });
  const similar = candidateSimilar
    .filter(
      (m) =>
        m.id !== id &&
        (m.type === base.type || m.genres.some((g) => base.genres.includes(g)))
    )
    .slice(0, 6);

  const avg = base.rating || 8.0;
  const count = base.ratingCount || 1200;
  const ratingsSummary = {
    average: avg,
    count: count,
    distribution: {
      5: Math.round(count * 0.65),
      4: Math.round(count * 0.22),
      3: Math.round(count * 0.09),
      2: Math.round(count * 0.03),
      1: Math.round(count * 0.01),
    },
  };

  const detail: MediaDetail = {
    ...base,
    trailerUrl,
    watchNowLink,
    downloadLink,
    torrentLink,
    credits,
    seasons,
    ratingsSummary,
    similar,
    groupedAvailability,
    attribution: {
      text: "Availability powered by JustWatch via TMDB",
      url: "https://www.themoviedb.org",
    },
  };

  await cache.set(cacheKey, detail, CACHE_TTLS.DETAILS, true);
  return detail;
}

/**
 * Selects featured hero titles for the homepage banner.
 * Checks visible HERO_SPOTLIGHT home sections first, then falls back to
 * trending and recently added catalog titles, prioritizing items with backdrops.
 */
export async function getHeroFeaturedMedia(limit = 5): Promise<MediaListItem[]> {
  const safeLimit = Math.max(1, Math.min(limit, 10));
  const cacheKey = `media:hero:${safeLimit}`;
  const cached = await cache.get<MediaListItem[]>(cacheKey);
  if (cached) return cached;

  const picked: MediaListItem[] = [];
  const seen = new Set<string>();

  const pushUnique = (items: MediaListItem[]) => {
    for (const item of items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      picked.push(item);
      if (picked.length >= safeLimit) return true;
    }
    return false;
  };

  try {
    const heroSection = await db.homeSection.findFirst({
      where: { type: "HERO_SPOTLIGHT", visible: true },
      orderBy: { position: "asc" },
    });

    if (heroSection && Array.isArray(heroSection.mediaIds) && heroSection.mediaIds.length > 0) {
      const featuredIds = heroSection.mediaIds.filter(
        (val): val is string => typeof val === "string" && val.length > 0
      );

      if (featuredIds.length > 0) {
        const records = await db.media.findMany({
          where: { id: { in: featuredIds }, hidden: false },
          include: {
            genres: { include: { genre: true } },
            moods: { include: { mood: true } },
            languages: true,
            availability: { include: { provider: true } },
          },
        });

        const byId = new Map(records.map((m) => [m.id, m]));
        const ordered = featuredIds
          .map((id) => byId.get(id))
          .filter((m): m is NonNullable<typeof m> => Boolean(m));

        const featuredItems: MediaListItem[] = ordered.map((m) => ({
          id: m.id,
          type: m.type,
          title: m.title,
          originalTitle: m.originalTitle,
          synopsis: m.synopsis,
          releaseDate: m.releaseDate,
          runtimeMinutes: m.runtimeMinutes,
          originCountry: m.originCountry,
          rating: m.rating,
          ratingCount: m.ratingCount,
          popularity: m.popularity,
          posterUrl: m.posterUrl,
          backdropUrl: m.backdropUrl,
          watchNowLink: isMovieType(m.type) ? (m.watchNowLink ?? null) : null,
          genres: m.genres.map((g) => g.genre.name),
          moods: m.moods.map((md) => md.mood.name),
          languages: m.languages.map((l) => l.code),
          availability: m.availability.map((av) => ({
            provider: av.provider.name,
            type: av.type,
            region: av.region,
            url: av.url,
            price: av.price ? Number(av.price) : null,
            currency: av.currency,
          })),
        }));

        if (pushUnique(featuredItems)) {
          await cache.set(cacheKey, picked, CACHE_TTLS.HOMEPAGE, true);
          return picked;
        }
      }
    }
  } catch {
    // Graceful fallback when homeSection table is unavailable or offline
  }

  const [trendingRes, recentRes] = await Promise.all([
    getMediaList({ sort: "trending", limit: 24 }),
    getMediaList({ sort: "recent", limit: 12 }),
  ]);

  const combined = [...trendingRes.items, ...recentRes.items];
  const withBackdrop = combined.filter((item) => Boolean(item.backdropUrl?.trim()));
  const withPoster = combined.filter((item) => !item.backdropUrl?.trim() && Boolean(item.posterUrl?.trim()));
  const rest = combined.filter((item) => !item.backdropUrl?.trim() && !item.posterUrl?.trim());

  if (!pushUnique(withBackdrop)) {
    if (!pushUnique(withPoster)) {
      pushUnique(rest);
    }
  }

  await cache.set(cacheKey, picked, CACHE_TTLS.HOMEPAGE, true);
  return picked;
}

