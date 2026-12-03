import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";
import { invalidateTaxonomyCache } from "@/lib/cache-invalidation";
import { db } from "@/lib/db";
import { resolveLanguageMeta } from "@/modules/media/language-helpers";

export const dynamic = "force-dynamic";

const CreateTaxonomySchema = z.object({
  type: z.enum(["genre", "mood", "language"]),
  name: z
    .string()
    .transform((s) => s.trim().replace(/\s+/g, " "))
    .pipe(z.string().min(2, "Name must be at least 2 characters").max(60)),
  slug: z
    .string()
    .transform((s) => s.trim().toLowerCase())
    .pipe(
      z
        .string()
        .min(2, "Slug must be at least 2 characters")
        .max(60)
        .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens")
    ),
  code: z
    .string()
    .trim()
    .toLowerCase()
    .max(16)
    .optional(),
});

const UpdateTaxonomySchema = z.object({
  type: z.enum(["genre", "mood", "language"]),
  id: z.string().trim().min(1, "ID is required"),
  name: z
    .string()
    .transform((s) => s.trim().replace(/\s+/g, " "))
    .pipe(z.string().min(2, "Name must be at least 2 characters").max(60)),
  slug: z
    .string()
    .transform((s) => s.trim().toLowerCase())
    .pipe(
      z
        .string()
        .min(2, "Slug must be at least 2 characters")
        .max(60)
        .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens")
    ),
  code: z
    .string()
    .trim()
    .toLowerCase()
    .max(16)
    .optional(),
});

function revalidatePublicTaxonomyPaths(kind?: "genre" | "mood" | "language", slug?: string) {
  try {
    revalidatePath("/", "layout");
    revalidatePath("/genres");
    revalidatePath("/moods");
    revalidatePath("/languages");
    if (kind === "genre" && slug) revalidatePath(`/genre/${slug}`);
    if (kind === "mood" && slug) revalidatePath(`/mood/${slug}`);
    if (kind === "language" && slug) revalidatePath(`/language/${slug}`);
  } catch {
    // Ignore outside Next.js request context (e.g. unit tests)
  }
}

export async function GET(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const q = new URL(req.url).searchParams.get("q")?.trim().toLowerCase() ?? "";

  try {
    const searchFilter = q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { slug: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : undefined;

    const [genres, moods, languages] = await Promise.all([
      db.genre.findMany({
        where: searchFilter,
        include: { _count: { select: { media: true } } },
        orderBy: { name: "asc" },
      }),
      db.mood.findMany({
        where: searchFilter,
        include: { _count: { select: { media: true } } },
        orderBy: { name: "asc" },
      }),
      db.language
        ? db.language.findMany({
            where: searchFilter,
            include: { _count: { select: { media: true } } },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
    ]);

    return NextResponse.json(
      {
        genres: genres.map((g) => ({
          id: g.id,
          name: g.name,
          slug: g.slug,
          count: g._count.media,
        })),
        moods: moods.map((m) => ({
          id: m.id,
          name: m.name,
          slug: m.slug,
          count: m._count.media,
        })),
        languages: languages.map((l) => ({
          id: l.id,
          name: l.name,
          slug: l.slug,
          code: l.code,
          count: l._count.media,
        })),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json(
      formatApiError("DB_UNAVAILABLE", "Database unavailable while loading taxonomies."),
      { status: 503 }
    );
  }
}

export async function POST(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(formatApiError("INVALID_JSON", "Invalid JSON payload"), { status: 400 });
  }

  const parsed = CreateTaxonomySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid taxonomy data"),
      { status: 400 }
    );
  }

  const { type, name, slug } = parsed.data;

  try {
    if (type === "genre") {
      const conflict = await db.genre.findFirst({
        where: {
          OR: [
            { slug },
            { name: { equals: name, mode: "insensitive" } },
          ],
        },
      });
      if (conflict) {
        const msg =
          conflict.slug === slug
            ? `A genre with slug '${slug}' already exists.`
            : `A genre named '${conflict.name}' already exists.`;
        return NextResponse.json(formatApiError("CONFLICT", msg), { status: 409 });
      }

      const item = await db.genre.create({ data: { name, slug } });
      await logAuditAction({
        actorId: authResult.user.id,
        action: "GENRE_CREATE",
        targetType: "Genre",
        targetId: item.id,
        meta: { name, slug },
      });
      await invalidateTaxonomyCache();
      revalidatePublicTaxonomyPaths("genre", slug);
      return NextResponse.json(
        { success: true, item: { ...item, count: 0 } },
        { status: 201 }
      );
    } else if (type === "mood") {
      const conflict = await db.mood.findFirst({
        where: {
          OR: [
            { slug },
            { name: { equals: name, mode: "insensitive" } },
          ],
        },
      });
      if (conflict) {
        const msg =
          conflict.slug === slug
            ? `A mood with slug '${slug}' already exists.`
            : `A mood named '${conflict.name}' already exists.`;
        return NextResponse.json(formatApiError("CONFLICT", msg), { status: 409 });
      }

      const item = await db.mood.create({ data: { name, slug } });
      await logAuditAction({
        actorId: authResult.user.id,
        action: "MOOD_CREATE",
        targetType: "Mood",
        targetId: item.id,
        meta: { name, slug },
      });
      await invalidateTaxonomyCache();
      revalidatePublicTaxonomyPaths("mood", slug);
      return NextResponse.json(
        { success: true, item: { ...item, count: 0 } },
        { status: 201 }
      );
    } else {
      const resolvedCode = parsed.data.code || resolveLanguageMeta(slug || name).code;
      const conflict = await db.language.findFirst({
        where: {
          OR: [
            { slug },
            { name: { equals: name, mode: "insensitive" } },
            ...(resolvedCode ? [{ code: { equals: resolvedCode, mode: "insensitive" as const } }] : []),
          ],
        },
      });
      if (conflict) {
        const msg =
          conflict.slug === slug
            ? `A language with slug '${slug}' already exists.`
            : conflict.name.toLowerCase() === name.toLowerCase()
              ? `A language named '${conflict.name}' already exists.`
              : `A language with code '${resolvedCode}' already exists.`;
        return NextResponse.json(formatApiError("CONFLICT", msg), { status: 409 });
      }

      const item = await db.language.create({
        data: { name, slug, code: resolvedCode || null },
      });
      await logAuditAction({
        actorId: authResult.user.id,
        action: "LANGUAGE_CREATE",
        targetType: "Language",
        targetId: item.id,
        meta: { name, slug, code: item.code },
      });
      await invalidateTaxonomyCache();
      revalidatePublicTaxonomyPaths("language", slug);
      return NextResponse.json(
        { success: true, item: { ...item, count: 0 } },
        { status: 201 }
      );
    }
  } catch (err) {
    return NextResponse.json(
      formatApiError("INTERNAL_ERROR", err instanceof Error ? err.message : "Failed to create taxonomy item"),
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(formatApiError("INVALID_JSON", "Invalid JSON payload"), { status: 400 });
  }

  const parsed = UpdateTaxonomySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid taxonomy data"),
      { status: 400 }
    );
  }

  const { type, id, name, slug } = parsed.data;

  try {
    if (type === "genre") {
      const existing = await db.genre.findUnique({ where: { id } });
      if (!existing) {
        return NextResponse.json(formatApiError("NOT_FOUND", "Genre not found"), { status: 404 });
      }

      const conflict = await db.genre.findFirst({
        where: {
          id: { not: id },
          OR: [
            { slug },
            { name: { equals: name, mode: "insensitive" } },
          ],
        },
      });
      if (conflict) {
        const msg =
          conflict.slug === slug
            ? `Another genre already uses slug '${slug}'.`
            : `Another genre is already named '${conflict.name}'.`;
        return NextResponse.json(formatApiError("CONFLICT", msg), { status: 409 });
      }

      const updated = await db.genre.update({
        where: { id },
        data: { name, slug },
        include: { _count: { select: { media: true } } },
      });

      await logAuditAction({
        actorId: authResult.user.id,
        action: "GENRE_UPDATE",
        targetType: "Genre",
        targetId: id,
        meta: { before: { name: existing.name, slug: existing.slug }, after: { name, slug } },
      });
      await invalidateTaxonomyCache();
      revalidatePublicTaxonomyPaths("genre", existing.slug);
      revalidatePublicTaxonomyPaths("genre", slug);

      return NextResponse.json({
        success: true,
        item: { id: updated.id, name: updated.name, slug: updated.slug, count: updated._count.media },
      });
    } else if (type === "mood") {
      const existing = await db.mood.findUnique({ where: { id } });
      if (!existing) {
        return NextResponse.json(formatApiError("NOT_FOUND", "Mood not found"), { status: 404 });
      }

      const conflict = await db.mood.findFirst({
        where: {
          id: { not: id },
          OR: [
            { slug },
            { name: { equals: name, mode: "insensitive" } },
          ],
        },
      });
      if (conflict) {
        const msg =
          conflict.slug === slug
            ? `Another mood already uses slug '${slug}'.`
            : `Another mood is already named '${conflict.name}'.`;
        return NextResponse.json(formatApiError("CONFLICT", msg), { status: 409 });
      }

      const updated = await db.mood.update({
        where: { id },
        data: { name, slug },
        include: { _count: { select: { media: true } } },
      });

      await logAuditAction({
        actorId: authResult.user.id,
        action: "MOOD_UPDATE",
        targetType: "Mood",
        targetId: id,
        meta: { before: { name: existing.name, slug: existing.slug }, after: { name, slug } },
      });
      await invalidateTaxonomyCache();
      revalidatePublicTaxonomyPaths("mood", existing.slug);
      revalidatePublicTaxonomyPaths("mood", slug);

      return NextResponse.json({
        success: true,
        item: { id: updated.id, name: updated.name, slug: updated.slug, count: updated._count.media },
      });
    } else {
      const existing = await db.language.findUnique({ where: { id } });
      if (!existing) {
        return NextResponse.json(formatApiError("NOT_FOUND", "Language not found"), { status: 404 });
      }

      const nextCode = parsed.data.code !== undefined ? parsed.data.code || null : existing.code;
      const conflict = await db.language.findFirst({
        where: {
          id: { not: id },
          OR: [
            { slug },
            { name: { equals: name, mode: "insensitive" } },
            ...(nextCode ? [{ code: { equals: nextCode, mode: "insensitive" as const } }] : []),
          ],
        },
      });
      if (conflict) {
        const msg =
          conflict.slug === slug
            ? `Another language already uses slug '${slug}'.`
            : `Another language is already named '${conflict.name}'.`;
        return NextResponse.json(formatApiError("CONFLICT", msg), { status: 409 });
      }

      const updated = await db.language.update({
        where: { id },
        data: { name, slug, code: nextCode },
        include: { _count: { select: { media: true } } },
      });

      await logAuditAction({
        actorId: authResult.user.id,
        action: "LANGUAGE_UPDATE",
        targetType: "Language",
        targetId: id,
        meta: {
          before: { name: existing.name, slug: existing.slug, code: existing.code },
          after: { name, slug, code: updated.code },
        },
      });
      await invalidateTaxonomyCache();
      revalidatePublicTaxonomyPaths("language", existing.slug);
      revalidatePublicTaxonomyPaths("language", slug);

      return NextResponse.json({
        success: true,
        item: {
          id: updated.id,
          name: updated.name,
          slug: updated.slug,
          code: updated.code,
          count: updated._count.media,
        },
      });
    }
  } catch (err) {
    return NextResponse.json(
      formatApiError("INTERNAL_ERROR", err instanceof Error ? err.message : "Failed to update taxonomy item"),
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const url = new URL(req.url);
  const type = url.searchParams.get("type");
  const id = url.searchParams.get("id");
  const confirm = url.searchParams.get("confirm") === "true";

  if (!id || (type !== "genre" && type !== "mood" && type !== "language")) {
    return NextResponse.json(formatApiError("MISSING_PARAM", "Valid type and id are required"), { status: 400 });
  }

  try {
    if (type === "genre") {
      const existing = await db.genre.findUnique({
        where: { id },
        include: { _count: { select: { media: true } } },
      });
      if (!existing) {
        return NextResponse.json(formatApiError("NOT_FOUND", "Genre not found"), { status: 404 });
      }

      if (existing._count.media > 0 && !confirm) {
        return NextResponse.json(
          {
            error: {
              code: "IN_USE",
              message: `Genre '${existing.name}' is currently assigned to ${existing._count.media} title(s). Confirm deletion to remove all genre assignments.`,
            },
            count: existing._count.media,
          },
          { status: 409 }
        );
      }

      await db.$transaction(async (tx) => {
        await tx.mediaGenre.deleteMany({ where: { genreId: id } });
        await tx.genre.delete({ where: { id } });
      });

      await logAuditAction({
        actorId: authResult.user.id,
        action: "GENRE_DELETE",
        targetType: "Genre",
        targetId: id,
        meta: { name: existing.name, slug: existing.slug, detachedMediaCount: existing._count.media },
      });
      await invalidateTaxonomyCache();
      revalidatePublicTaxonomyPaths("genre", existing.slug);
    } else if (type === "mood") {
      const existing = await db.mood.findUnique({
        where: { id },
        include: { _count: { select: { media: true } } },
      });
      if (!existing) {
        return NextResponse.json(formatApiError("NOT_FOUND", "Mood not found"), { status: 404 });
      }

      if (existing._count.media > 0 && !confirm) {
        return NextResponse.json(
          {
            error: {
              code: "IN_USE",
              message: `Mood '${existing.name}' is currently assigned to ${existing._count.media} title(s). Confirm deletion to remove all mood assignments.`,
            },
            count: existing._count.media,
          },
          { status: 409 }
        );
      }

      await db.$transaction(async (tx) => {
        await tx.mediaMood.deleteMany({ where: { moodId: id } });
        await tx.mood.delete({ where: { id } });
      });

      await logAuditAction({
        actorId: authResult.user.id,
        action: "MOOD_DELETE",
        targetType: "Mood",
        targetId: id,
        meta: { name: existing.name, slug: existing.slug, detachedMediaCount: existing._count.media },
      });
      await invalidateTaxonomyCache();
      revalidatePublicTaxonomyPaths("mood", existing.slug);
    } else {
      const existing = await db.language.findUnique({
        where: { id },
        include: { _count: { select: { media: true } } },
      });
      if (!existing) {
        return NextResponse.json(formatApiError("NOT_FOUND", "Language not found"), { status: 404 });
      }

      if (existing._count.media > 0 && !confirm) {
        return NextResponse.json(
          {
            error: {
              code: "IN_USE",
              message: `Language '${existing.name}' is currently assigned to ${existing._count.media} title relationship(s). Confirm deletion to remove all assignments.`,
            },
            count: existing._count.media,
          },
          { status: 409 }
        );
      }

      await db.$transaction(async (tx) => {
        await tx.mediaLanguage.deleteMany({ where: { languageId: id } });
        await tx.language.delete({ where: { id } });
      });

      await logAuditAction({
        actorId: authResult.user.id,
        action: "LANGUAGE_DELETE",
        targetType: "Language",
        targetId: id,
        meta: {
          name: existing.name,
          slug: existing.slug,
          code: existing.code,
          detachedMediaCount: existing._count.media,
        },
      });
      await invalidateTaxonomyCache();
      revalidatePublicTaxonomyPaths("language", existing.slug);
    }

    return NextResponse.json({ success: true, message: `Removed ${type} '${id}'.` });
  } catch (err) {
    return NextResponse.json(
      formatApiError("INTERNAL_ERROR", err instanceof Error ? err.message : "Failed to delete taxonomy item"),
      { status: 500 }
    );
  }
}
