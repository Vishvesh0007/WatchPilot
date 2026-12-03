import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";
import {
  AdminUpdateMediaSchema,
  isMovieType,
  validateMovieDistributionLinks,
} from "@/modules/media/distribution-links";
import { validateGenreIds, validateMoodIds } from "@/modules/media/genre-helpers";
import { normalizeLanguageKind, validateLanguageIds } from "@/modules/media/language-helpers";
import { invalidateTaxonomyCache } from "@/lib/cache-invalidation";
import {
  adminMediaStore,
  findExactFixtureMediaById,
  invalidateMediaCache,
} from "@/modules/media/admin-store";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const authResult = await requireAdminRole(request, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await params;
  try {
    let media: Record<string, unknown> | null = null;
    let dbReachable = true;
    try {
      const dbRecord = await db.media.findUnique({
        where: { id },
        include: {
          genres: { include: { genre: true } },
          moods: { include: { mood: true } },
          languages: { include: { language: true } },
          availability: { include: { provider: true } },
        },
      });
      if (dbRecord) {
        const langRows = dbRecord.languages ?? [];
        media = {
          ...dbRecord,
          genreIds: dbRecord.genres.map((g) => g.genreId),
          moodIds: dbRecord.moods.map((m) => m.moodId),
          originalLanguageIds: langRows
            .filter((l) => normalizeLanguageKind(l.kind) === "original" && l.languageId)
            .map((l) => l.languageId as string),
          audioLanguageIds: langRows
            .filter((l) => normalizeLanguageKind(l.kind) === "audio" && l.languageId)
            .map((l) => l.languageId as string),
          subtitleLanguageIds: langRows
            .filter((l) => normalizeLanguageKind(l.kind) === "subtitle" && l.languageId)
            .map((l) => l.languageId as string),
          watchNowLink: isMovieType(dbRecord.type) ? (dbRecord.watchNowLink ?? null) : null,
          downloadLink: isMovieType(dbRecord.type) ? (dbRecord.downloadLink ?? null) : null,
          torrentLink: isMovieType(dbRecord.type) ? (dbRecord.torrentLink ?? null) : null,
        };
      }
    } catch {
      dbReachable = false;
    }

    if (!media) {
      const fallback = adminMediaStore.get(id) ?? findExactFixtureMediaById(id);
      if (fallback) {
        media = {
          ...fallback,
          watchNowLink: isMovieType(fallback.type) ? fallback.watchNowLink : null,
          downloadLink: isMovieType(fallback.type) ? fallback.downloadLink : null,
          torrentLink: isMovieType(fallback.type) ? fallback.torrentLink : null,
        };
      }
    }

    if (!media) {
      return NextResponse.json(
        formatApiError("NOT_FOUND", `Title with ID '${id}' not found.`),
        { status: 404 }
      );
    }

    return NextResponse.json({ media });
  } catch (error) {
    return NextResponse.json(
      formatApiError("INTERNAL_ERROR", "Failed to load title for admin edit", [
        error instanceof Error ? error.message : "Unknown error",
      ]),
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const authResult = await requireAdminRole(request, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await params;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      formatApiError("INVALID_JSON", "Request body must be valid JSON."),
      { status: 400 }
    );
  }

  const parsed = AdminUpdateMediaSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError(
        "VALIDATION_FAILED",
        parsed.error.issues[0]?.message || "Invalid media update payload.",
        parsed.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        }))
      ),
      { status: 400 }
    );
  }

  const bodyObj = rawBody as Record<string, unknown>;
  const data = parsed.data;

  try {
    let dbReachable = true;
    let existingDb: Awaited<ReturnType<typeof db.media.findUnique>> = null;
    try {
      existingDb = await db.media.findUnique({ where: { id } });
    } catch {
      dbReachable = false;
    }

    const existingOffline = !existingDb
      ? (adminMediaStore.get(id) ?? findExactFixtureMediaById(id))
      : null;

    const existingRecord = existingDb ?? existingOffline;

    if (!existingRecord) {
      return NextResponse.json(
        formatApiError("NOT_FOUND", `Title with ID '${id}' not found.`),
        { status: 404 }
      );
    }

    const hasWatchNowField = Object.prototype.hasOwnProperty.call(bodyObj, "watchNowLink");
    const hasDownloadField = Object.prototype.hasOwnProperty.call(bodyObj, "downloadLink");
    const hasTorrentField = Object.prototype.hasOwnProperty.call(bodyObj, "torrentLink");

    const linkValidation = await validateMovieDistributionLinks({
      type: existingRecord.type,
      watchNowLink: hasWatchNowField ? data.watchNowLink : undefined,
      downloadLink: hasDownloadField ? data.downloadLink : undefined,
      torrentLink: hasTorrentField ? data.torrentLink : undefined,
    });

    if (!linkValidation.isValid) {
      return NextResponse.json(
        formatApiError(linkValidation.code, linkValidation.message, [
          { field: linkValidation.field, message: linkValidation.message },
        ]),
        { status: 400 }
      );
    }

    const updatedData: Record<string, unknown> = {};
    if (data.title !== undefined) updatedData.title = data.title;
    if (data.originalTitle !== undefined) updatedData.originalTitle = data.originalTitle;
    if (data.synopsis !== undefined) updatedData.synopsis = data.synopsis;
    if (data.releaseDate !== undefined) {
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
        updatedData.releaseDate = d;
      } else {
        updatedData.releaseDate = null;
      }
    }
    if (data.runtimeMinutes !== undefined) updatedData.runtimeMinutes = data.runtimeMinutes;
    if (data.originCountry !== undefined) updatedData.originCountry = data.originCountry;
    if (data.rating !== undefined) updatedData.rating = data.rating;
    if (data.posterUrl !== undefined) updatedData.posterUrl = data.posterUrl;
    if (data.backdropUrl !== undefined) updatedData.backdropUrl = data.backdropUrl;
    if (data.trailerUrl !== undefined) updatedData.trailerUrl = data.trailerUrl;
    if (data.lockedFields !== undefined) updatedData.lockedFields = data.lockedFields;
    if (data.hidden !== undefined) updatedData.hidden = data.hidden;

    if (hasWatchNowField && isMovieType(existingRecord.type)) {
      updatedData.watchNowLink = linkValidation.watchNowLink ?? null;
    }
    if (hasDownloadField && isMovieType(existingRecord.type)) {
      updatedData.downloadLink = linkValidation.downloadLink ?? null;
    }
    if (hasTorrentField && isMovieType(existingRecord.type)) {
      updatedData.torrentLink = linkValidation.torrentLink ?? null;
    }

    const beforeSnapshot: Record<string, unknown> = {};
    const afterSnapshot: Record<string, unknown> = {};
    for (const key of Object.keys(updatedData)) {
      beforeSnapshot[key] =
        (existingRecord as Record<string, unknown>)[key] ?? null;
      afterSnapshot[key] = updatedData[key] ?? null;
    }

    const hasGenreIdsField = Object.prototype.hasOwnProperty.call(bodyObj, "genreIds");
    let validatedGenreIds: string[] | undefined;
    if (hasGenreIdsField && data.genreIds !== undefined && dbReachable && existingDb) {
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
    }

    const hasMoodIdsField = Object.prototype.hasOwnProperty.call(bodyObj, "moodIds");
    let validatedMoodIds: string[] | undefined;
    if (hasMoodIdsField && data.moodIds !== undefined && dbReachable && existingDb) {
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
    }

    const hasOriginalLangField = Object.prototype.hasOwnProperty.call(bodyObj, "originalLanguageIds");
    const hasAudioLangField = Object.prototype.hasOwnProperty.call(bodyObj, "audioLanguageIds");
    const hasLanguageIdsField = Object.prototype.hasOwnProperty.call(bodyObj, "languageIds");
    const hasSubtitleLangField = Object.prototype.hasOwnProperty.call(bodyObj, "subtitleLanguageIds");

    const rawOriginalIds = hasOriginalLangField ? data.originalLanguageIds : undefined;
    const rawAudioIds = hasAudioLangField
      ? data.audioLanguageIds
      : hasLanguageIdsField
        ? data.languageIds
        : undefined;
    const rawSubtitleIds = hasSubtitleLangField ? data.subtitleLanguageIds : undefined;

    const allRequestedLangIds = Array.from(
      new Set([...(rawOriginalIds ?? []), ...(rawAudioIds ?? []), ...(rawSubtitleIds ?? [])])
    );

    const validatedLangMap = new Map<
      string,
      { id: string; slug: string; name: string; code: string | null }
    >();
    if (allRequestedLangIds.length > 0 && dbReachable && existingDb) {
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
    }

    let updatedMedia: Record<string, unknown>;
    if (dbReachable && existingDb) {
      const dbUpdated = await db.$transaction(async (tx) => {
        if (Object.keys(updatedData).length > 0) {
          await tx.media.update({
            where: { id },
            data: updatedData,
          });
        }

        if (validatedGenreIds !== undefined) {
          await tx.mediaGenre.deleteMany({ where: { mediaId: id } });
          if (validatedGenreIds.length > 0) {
            await tx.mediaGenre.createMany({
              data: validatedGenreIds.map((genreId) => ({
                mediaId: id,
                genreId,
              })),
              skipDuplicates: true,
            });
          }
        }

        if (validatedMoodIds !== undefined) {
          await tx.mediaMood.deleteMany({ where: { mediaId: id } });
          if (validatedMoodIds.length > 0) {
            await tx.mediaMood.createMany({
              data: validatedMoodIds.map((moodId) => ({
                mediaId: id,
                moodId,
                weight: 1.0,
              })),
              skipDuplicates: true,
            });
          }
        }

        const replaceLangKind = async (
          ids: string[] | undefined,
          deleteKinds: string[],
          targetKind: "original" | "audio" | "subtitle"
        ) => {
          if (ids === undefined) return;
          await tx.mediaLanguage.deleteMany({
            where: { mediaId: id, kind: { in: deleteKinds } },
          });
          const unique = Array.from(new Set(ids));
          if (unique.length > 0) {
            const rows = unique
              .map((lid) => {
                const rec = validatedLangMap.get(lid);
                if (!rec) return null;
                return {
                  mediaId: id,
                  languageId: rec.id,
                  code: (rec.code || rec.slug).toLowerCase(),
                  kind: targetKind,
                };
              })
              .filter((r): r is NonNullable<typeof r> => Boolean(r));
            if (rows.length > 0) {
              await tx.mediaLanguage.createMany({
                data: rows,
                skipDuplicates: true,
              });
            }
          }
        };

        await replaceLangKind(rawOriginalIds, ["original"], "original");
        await replaceLangKind(rawAudioIds, ["audio", "dub"], "audio");
        await replaceLangKind(rawSubtitleIds, ["subtitle"], "subtitle");

        return tx.media.findUniqueOrThrow({
          where: { id },
          include: {
            genres: { include: { genre: true } },
            moods: { include: { mood: true } },
            languages: { include: { language: true } },
          },
        });
      });

      const updatedLangs = dbUpdated.languages ?? [];
      updatedMedia = {
        ...dbUpdated,
        genreIds: (dbUpdated.genres ?? []).map((g) => g.genreId),
        moodIds: (dbUpdated.moods ?? []).map((m) => m.moodId),
        originalLanguageIds: updatedLangs
          .filter((l) => normalizeLanguageKind(l.kind) === "original" && l.languageId)
          .map((l) => l.languageId as string),
        audioLanguageIds: updatedLangs
          .filter((l) => normalizeLanguageKind(l.kind) === "audio" && l.languageId)
          .map((l) => l.languageId as string),
        subtitleLanguageIds: updatedLangs
          .filter((l) => normalizeLanguageKind(l.kind) === "subtitle" && l.languageId)
          .map((l) => l.languageId as string),
        watchNowLink: isMovieType(dbUpdated.type) ? (dbUpdated.watchNowLink ?? null) : null,
        downloadLink: isMovieType(dbUpdated.type) ? (dbUpdated.downloadLink ?? null) : null,
        torrentLink: isMovieType(dbUpdated.type) ? (dbUpdated.torrentLink ?? null) : null,
      };
    } else {
      const baseOffline = existingOffline!;
      const mergedOffline = {
        ...baseOffline,
        ...updatedData,
        updatedAt: new Date().toISOString(),
      };
      adminMediaStore.set(id, mergedOffline);
      updatedMedia = {
        ...mergedOffline,
        watchNowLink: isMovieType(mergedOffline.type) ? mergedOffline.watchNowLink : null,
        downloadLink: isMovieType(mergedOffline.type) ? mergedOffline.downloadLink : null,
        torrentLink: isMovieType(mergedOffline.type) ? mergedOffline.torrentLink : null,
      };
    }

    await logAuditAction({
      actorId: authResult.user.id,
      action: "MEDIA_UPDATE",
      targetType: "Media",
      targetId: id,
      meta: {
        changes: Object.keys(updatedData),
        before: beforeSnapshot,
        after: afterSnapshot,
        lockedFields: data.lockedFields,
      },
    });

    await Promise.all([invalidateMediaCache(id), invalidateTaxonomyCache()]);
    try {
      revalidatePath("/", "layout");
      revalidatePath("/languages");
      revalidatePath(`/title/${id}`);
    } catch {
      // Ignore outside Next.js request context (e.g. unit tests)
    }

    return NextResponse.json({
      success: true,
      media: updatedMedia,
    });
  } catch (error) {
    return NextResponse.json(
      formatApiError("INTERNAL_ERROR", "Failed to update title", [
        error instanceof Error ? error.message : "Unknown error",
      ]),
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const authResult = await requireAdminRole(request, ["ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await params;

  try {
    let deleted = false;
    let deletedTitle = id;

    try {
      const existing = await db.media.findUnique({ where: { id }, select: { id: true, title: true } });
      if (existing) {
        deletedTitle = existing.title;
        await db.media.delete({ where: { id } });
        deleted = true;
      }
    } catch {
      // DB offline; check offline store
    }

    if (!deleted && adminMediaStore.has(id)) {
      deletedTitle = adminMediaStore.get(id)?.title || id;
      adminMediaStore.delete(id);
      deleted = true;
    }

    if (!deleted) {
      return NextResponse.json(
        formatApiError("NOT_FOUND", `Title with ID '${id}' not found.`),
        { status: 404 }
      );
    }

    await logAuditAction({
      actorId: authResult.user.id,
      action: "MEDIA_DELETE",
      targetType: "Media",
      targetId: id,
      meta: { title: deletedTitle },
    });

    await Promise.all([invalidateMediaCache(id), invalidateTaxonomyCache()]);
    try {
      revalidatePath("/", "layout");
      revalidatePath("/languages");
      revalidatePath(`/title/${id}`);
    } catch {
      // Ignore outside Next.js request context (e.g. unit tests)
    }

    return NextResponse.json({ success: true, id });
  } catch (error) {
    return NextResponse.json(
      formatApiError("INTERNAL_ERROR", "Failed to remove title", [
        error instanceof Error ? error.message : "Unknown error",
      ]),
      { status: 500 }
    );
  }
}
