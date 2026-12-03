import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";
import { invalidateTaxonomyCache } from "@/lib/cache-invalidation";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const CreateTaxonomySchema = z.object({
  type: z.enum(["genre", "mood"]),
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
});

const UpdateTaxonomySchema = z.object({
  type: z.enum(["genre", "mood"]),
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
});

function revalidatePublicGenrePaths(slug?: string) {
  try {
    revalidatePath("/", "layout");
    revalidatePath("/genres");
    if (slug) revalidatePath(`/genre/${slug}`);
  } catch {
    // Ignore outside Next.js request context (e.g. unit tests)
  }
}

export async function GET(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const q = new URL(req.url).searchParams.get("q")?.trim().toLowerCase() ?? "";

  try {
    const [genres, moods] = await Promise.all([
      db.genre.findMany({
        where: q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { slug: { contains: q, mode: "insensitive" } },
              ],
            }
          : undefined,
        include: { _count: { select: { media: true } } },
        orderBy: { name: "asc" },
      }),
      db.mood.findMany({
        where: q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { slug: { contains: q, mode: "insensitive" } },
              ],
            }
          : undefined,
        include: { _count: { select: { media: true } } },
        orderBy: { name: "asc" },
      }),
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
      revalidatePublicGenrePaths(slug);
      return NextResponse.json(
        { success: true, item: { ...item, count: 0 } },
        { status: 201 }
      );
    } else {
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
      revalidatePublicGenrePaths();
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
      revalidatePublicGenrePaths(existing.slug);
      revalidatePublicGenrePaths(slug);

      return NextResponse.json({
        success: true,
        item: { id: updated.id, name: updated.name, slug: updated.slug, count: updated._count.media },
      });
    } else {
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
      revalidatePublicGenrePaths();

      return NextResponse.json({
        success: true,
        item: { id: updated.id, name: updated.name, slug: updated.slug, count: updated._count.media },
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

  if (!id || (type !== "genre" && type !== "mood")) {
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
      revalidatePublicGenrePaths(existing.slug);
    } else {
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
      revalidatePublicGenrePaths();
    }

    return NextResponse.json({ success: true, message: `Removed ${type} '${id}'.` });
  } catch (err) {
    return NextResponse.json(
      formatApiError("INTERNAL_ERROR", err instanceof Error ? err.message : "Failed to delete taxonomy item"),
      { status: 500 }
    );
  }
}
