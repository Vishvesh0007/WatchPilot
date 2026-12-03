import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";
import { getMediaList } from "@/modules/media/service";
import {
  AdminCreateMediaSchema,
  isMovieType,
  validateMovieDistributionLinks,
} from "@/modules/media/distribution-links";
import { validateGenreIds, validateMoodIds } from "@/modules/media/genre-helpers";
import { validateLanguageIds } from "@/modules/media/language-helpers";
import { adminMediaStore, invalidateMediaCache } from "@/modules/media/admin-store";
import { invalidateTaxonomyCache } from "@/lib/cache-invalidation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authResult = await requireAdminRole(request, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") || "";
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20", 10)));

  try {
    const where: Record<string, unknown> = {};
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { originalTitle: { contains: q, mode: "insensitive" } },
      ];
    }

    const [items, total] = await Promise.all([
      db.media.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { updatedAt: "desc" },
        include: {
          genres: { include: { genre: true } },
          moods: { include: { mood: true } },
          languages: { include: { language: true } },
          _count: { select: { availability: true } },
        },
      }),
      db.media.count({ where }),
    ]);

    if (items.length > 0) {
      return NextResponse.json({
        items: items.map((item) => ({
          id: item.id,
          title: item.title,
          originalTitle: item.originalTitle,
          type: item.type,
          releaseDate: item.releaseDate,
          rating: item.rating,
          posterUrl: item.posterUrl,
          watchNowLink: isMovieType(item.type) ? (item.watchNowLink ?? null) : null,
          downloadLink: isMovieType(item.type) ? (item.downloadLink ?? null) : null,
          torrentLink: isMovieType(item.type) ? (item.torrentLink ?? null) : null,
          hidden: item.hidden,
          lockedFields: (item.lockedFields as string[]) || [],
          genres: item.genres.map((g) => g.genre.name),
          moods: item.moods.map((m) => m.mood.name),
          languages: (item.languages ?? []).map((l) => l.language?.name || l.code),
          availabilityCount: item._count.availability,
          updatedAt: item.updatedAt,
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      });
    }
  } catch {
    // Database query failed, fallback to offline store + fixtures
  }

  const storedItems = Array.from(adminMediaStore.values()).map((item) => ({
    ...item,
    watchNowLink: isMovieType(item.type) ? item.watchNowLink : null,
    downloadLink: isMovieType(item.type) ? item.downloadLink : null,
    torrentLink: isMovieType(item.type) ? item.torrentLink : null,
    availabilityCount: item.availability?.length || 0,
  }));

  const result = await getMediaList({ page: 1, limit: 100 });
  const fixtureItems = result.items
    .filter((f) => !adminMediaStore.has(f.id))
    .map((item) => ({
      ...item,
      watchNowLink: null,
      downloadLink: null,
      torrentLink: null,
      hidden: false,
      lockedFields: [] as string[],
      availabilityCount: item.availability?.length || 0,
      updatedAt: new Date().toISOString(),
    }));

  let filtered = [...storedItems, ...fixtureItems];
  if (q) {
    const lower = q.toLowerCase();
    filtered = filtered.filter(
      (m) =>
        m.title.toLowerCase().includes(lower) ||
        (m.originalTitle && m.originalTitle.toLowerCase().includes(lower))
    );
  }

  const pagedItems = filtered.slice((page - 1) * limit, page * limit);

  return NextResponse.json({
    items: pagedItems,
    pagination: {
      page,
      limit,
      total: filtered.length,
      totalPages: Math.ceil(filtered.length / limit) || 1,
    },
  });
}

export async function POST(request: NextRequest) {
  const authResult = await requireAdminRole(request, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      formatApiError("INVALID_JSON", "Request body must be valid JSON."),
      { status: 400 }
    );
  }

  const parsed = AdminCreateMediaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError(
        "VALIDATION_FAILED",
        parsed.error.issues[0]?.message || "Invalid media payload.",
        parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        }))
      ),
      { status: 400 }
    );
  }

  const data = parsed.data;
  const linkValidation = await validateMovieDistributionLinks({
    type: data.type,
    watchNowLink: data.watchNowLink,
    downloadLink: data.downloadLink,
    torrentLink: data.torrentLink,
  });

  if (!linkValidation.isValid) {
    return NextResponse.json(
      formatApiError(linkValidation.code, linkValidation.message, [
        { field: linkValidation.field, message: linkValidation.message },
      ]),
      { status: 400 }
    );
  }

  let parsedReleaseDate: Date | null = null;
  if (data.releaseDate && data.releaseDate.trim() !== "") {
    const d = new Date(data.releaseDate);
    if (Number.isNaN(d.getTime())) {
      return NextResponse.json(
        formatApiError("VALIDATION_FAILED", "Invalid releaseDate format.", [
          { field: "releaseDate", message: "Invalid release date." },
        ]),
        { status: 400 }
      );
    }
    parsedReleaseDate = d;
  }

  const normalizedWatchNowLink = isMovieType(data.type)
    ? (linkValidation.watchNowLink ?? null)
    : null;
  const normalizedDownloadLink = isMovieType(data.type)
    ? (linkValidation.downloadLink ?? null)
    : null;
  const normalizedTorrentLink = isMovieType(data.type)
    ? (linkValidation.torrentLink ?? null)
    : null;

  let validatedGenreIds: string[] = [];
  if (data.genreIds && data.genreIds.length > 0) {
    try {
      const genreCheck = await validateGenreIds(data.genreIds);
      if (!genreCheck.valid) {
        return NextResponse.json(
          formatApiError("VALIDATION_FAILED", `Invalid genre ID(s): ${genreCheck.invalidIds.join(", ")}`, [
            { field: "genreIds", message: "One or more selected genres do not exist." },
          ]),
          { status: 400 }
        );
      }
      validatedGenreIds = genreCheck.uniqueIds;
    } catch {
      // DB offline fallback
      validatedGenreIds = Array.from(new Set(data.genreIds));
    }
  }

  let validatedMoodIds: string[] = [];
  if (data.moodIds && data.moodIds.length > 0) {
    try {
      const moodCheck = await validateMoodIds(data.moodIds);
      if (!moodCheck.valid) {
        return NextResponse.json(
          formatApiError("VALIDATION_FAILED", `Invalid mood ID(s): ${moodCheck.invalidIds.join(", ")}`, [
            { field: "moodIds", message: "One or more selected moods do not exist." },
          ]),
          { status: 400 }
        );
      }
      validatedMoodIds = moodCheck.uniqueIds;
    } catch {
      validatedMoodIds = Array.from(new Set(data.moodIds));
    }
  }

  const audioIdsInput = data.audioLanguageIds ?? data.languageIds ?? [];
  const originalIdsInput = data.originalLanguageIds ?? [];
  const subtitleIdsInput = data.subtitleLanguageIds ?? [];
  const allRequestedLangIds = Array.from(
    new Set([...originalIdsInput, ...audioIdsInput, ...subtitleIdsInput])
  );

  let validatedLangMap = new Map<string, { id: string; slug: string; name: string; code: string | null }>();
  if (allRequestedLangIds.length > 0) {
    try {
      const langCheck = await validateLanguageIds(allRequestedLangIds);
      if (!langCheck.valid) {
        return NextResponse.json(
          formatApiError("VALIDATION_FAILED", `Invalid language ID(s): ${langCheck.invalidIds.join(", ")}`, [
            { field: "languageIds", message: "One or more selected languages do not exist." },
          ]),
          { status: 400 }
        );
      }
      for (const rec of langCheck.records) {
        validatedLangMap.set(rec.id, rec);
      }
    } catch {
      // Offline fallback if DB is unreachable
    }
  }

  let createdMedia: {
    id: string;
    type: string;
    title: string;
    originalTitle: string | null;
    synopsis: string | null;
    releaseDate: Date | null;
    runtimeMinutes: number | null;
    originCountry: string | null;
    rating: number | null;
    posterUrl: string | null;
    backdropUrl: string | null;
    trailerUrl: string | null;
    watchNowLink: string | null;
    downloadLink: string | null;
    torrentLink: string | null;
    hidden: boolean;
    lockedFields: unknown;
    genres?: { id: string; name: string; slug: string }[];
    moods?: { id: string; name: string; slug: string }[];
    languages?: { id: string | null; code: string; kind: string; name: string; slug: string }[];
  };

  try {
    createdMedia = await db.$transaction(async (tx) => {
      const created = await tx.media.create({
        data: {
          type: data.type,
          title: data.title,
          originalTitle: data.originalTitle || null,
          synopsis: data.synopsis || null,
          releaseDate: parsedReleaseDate,
          runtimeMinutes: data.runtimeMinutes ?? null,
          originCountry: data.originCountry || null,
          rating: data.rating ?? null,
          posterUrl: data.posterUrl ?? null,
          backdropUrl: data.backdropUrl ?? null,
          trailerUrl: data.trailerUrl ?? null,
          watchNowLink: normalizedWatchNowLink,
          downloadLink: normalizedDownloadLink,
          torrentLink: normalizedTorrentLink,
          hidden: data.hidden ?? false,
          lockedFields: data.lockedFields ?? [],
        },
      });

      if (validatedGenreIds.length > 0) {
        await tx.mediaGenre.createMany({
          data: validatedGenreIds.map((genreId) => ({
            mediaId: created.id,
            genreId,
          })),
          skipDuplicates: true,
        });
      }

      if (validatedMoodIds.length > 0) {
        await tx.mediaMood.createMany({
          data: validatedMoodIds.map((moodId) => ({
            mediaId: created.id,
            moodId,
            weight: 1.0,
          })),
          skipDuplicates: true,
        });
      }

      const languageRows: { mediaId: string; languageId: string; code: string; kind: string }[] = [];
      const pushLangRows = (ids: string[], kind: "original" | "audio" | "subtitle") => {
        for (const lid of new Set(ids)) {
          const langRec = validatedLangMap.get(lid);
          if (langRec) {
            languageRows.push({
              mediaId: created.id,
              languageId: langRec.id,
              code: (langRec.code || langRec.slug).toLowerCase(),
              kind,
            });
          }
        }
      };
      pushLangRows(originalIdsInput, "original");
      pushLangRows(audioIdsInput, "audio");
      pushLangRows(subtitleIdsInput, "subtitle");

      if (languageRows.length > 0) {
        await tx.mediaLanguage.createMany({
          data: languageRows,
          skipDuplicates: true,
        });
      }

      const withTaxonomies = await tx.media.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          genres: { include: { genre: true } },
          moods: { include: { mood: true } },
          languages: { include: { language: true } },
        },
      });

      return {
        ...withTaxonomies,
        genres: (withTaxonomies.genres ?? []).map((g) => ({
          id: g.genre.id,
          name: g.genre.name,
          slug: g.genre.slug,
        })),
        moods: (withTaxonomies.moods ?? []).map((m) => ({
          id: m.mood.id,
          name: m.mood.name,
          slug: m.mood.slug,
        })),
        languages: (withTaxonomies.languages ?? []).map((l) => ({
          id: l.languageId,
          code: l.code,
          kind: l.kind,
          name: l.language?.name || l.code,
          slug: l.language?.slug || l.code,
        })),
      };
    });
  } catch {
    const fallbackId = `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const offlineRecord = {
      id: fallbackId,
      type: data.type,
      title: data.title,
      originalTitle: data.originalTitle || null,
      synopsis: data.synopsis || null,
      releaseDate: parsedReleaseDate,
      runtimeMinutes: data.runtimeMinutes ?? null,
      originCountry: data.originCountry || null,
      rating: data.rating ?? null,
      ratingCount: 0,
      popularity: 0,
      posterUrl: data.posterUrl ?? null,
      backdropUrl: data.backdropUrl ?? null,
      trailerUrl: data.trailerUrl ?? null,
      watchNowLink: normalizedWatchNowLink,
      downloadLink: normalizedDownloadLink,
      torrentLink: normalizedTorrentLink,
      hidden: data.hidden ?? false,
      lockedFields: data.lockedFields ?? [],
      genres: [],
      moods: [],
      languages: [],
      availability: [],
      updatedAt: new Date().toISOString(),
    };
    adminMediaStore.set(fallbackId, offlineRecord);
    createdMedia = offlineRecord;
  }

  await logAuditAction({
    actorId: authResult.user.id,
    action: "MEDIA_CREATE",
    targetType: "Media",
    targetId: createdMedia.id,
    meta: {
      type: createdMedia.type,
      title: createdMedia.title,
      after: {
        watchNowLink: createdMedia.watchNowLink,
        downloadLink: createdMedia.downloadLink,
        torrentLink: createdMedia.torrentLink,
      },
    },
  });

  await Promise.all([
    invalidateMediaCache(createdMedia.id),
    invalidateTaxonomyCache(),
  ]);
  try {
    revalidatePath("/", "layout");
    revalidatePath("/languages");
  } catch {
    // Ignore outside Next.js request context (e.g. unit tests)
  }

  return NextResponse.json(
    {
      success: true,
      media: {
        ...createdMedia,
        watchNowLink: isMovieType(createdMedia.type) ? createdMedia.watchNowLink : null,
        downloadLink: isMovieType(createdMedia.type) ? createdMedia.downloadLink : null,
        torrentLink: isMovieType(createdMedia.type) ? createdMedia.torrentLink : null,
      },
    },
    { status: 201 }
  );
}
