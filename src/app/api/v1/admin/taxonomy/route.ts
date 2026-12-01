import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";
import { invalidateTaxonomyCache } from "@/lib/cache-invalidation";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const CreateTaxonomySchema = z.object({
  type: z.enum(["genre", "mood"]),
  name: z.string().min(2, "Name must be at least 2 characters"),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
});

// In-memory fallback
let mockGenres = [
  { id: "g-1", name: "Animation", slug: "animation" },
  { id: "g-2", name: "Action", slug: "action" },
  { id: "g-3", name: "Sci-Fi", slug: "sci-fi" },
  { id: "g-4", name: "Fantasy", slug: "fantasy" },
  { id: "g-5", name: "Drama", slug: "drama" },
];

let mockMoods = [
  { id: "m-1", name: "Mind-Bending", slug: "mind-bending" },
  { id: "m-2", name: "Feel-Good", slug: "feel-good" },
  { id: "m-3", name: "Emotional", slug: "emotional" },
  { id: "m-4", name: "Dark", slug: "dark" },
];

export async function GET(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  try {
    const genres = await db.genre.findMany({ orderBy: { name: "asc" } });
    const moods = await db.mood.findMany({ orderBy: { name: "asc" } });
    return NextResponse.json({
      genres: genres.length > 0 ? genres : mockGenres,
      moods: moods.length > 0 ? moods : mockMoods,
    });
  } catch {
    return NextResponse.json({ genres: mockGenres, moods: mockMoods });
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
      const item = await db.genre.create({ data: { name, slug } });
      await logAuditAction({
        actorId: authResult.user.id,
        action: "GENRE_CREATE",
        targetType: "Genre",
        targetId: item.id,
        meta: { name, slug },
      });
      await invalidateTaxonomyCache();
      return NextResponse.json({ success: true, item }, { status: 201 });
    } else {
      const item = await db.mood.create({ data: { name, slug } });
      await logAuditAction({
        actorId: authResult.user.id,
        action: "MOOD_CREATE",
        targetType: "Mood",
        targetId: item.id,
        meta: { name, slug },
      });
      await invalidateTaxonomyCache();
      return NextResponse.json({ success: true, item }, { status: 201 });
    }
  } catch {
    const newItem = { id: `${type}-${Date.now()}`, name, slug };
    if (type === "genre") mockGenres.push(newItem);
    else mockMoods.push(newItem);

    await logAuditAction({
      actorId: authResult.user.id,
      action: `${type.toUpperCase()}_CREATE`,
      targetType: type === "genre" ? "Genre" : "Mood",
      targetId: newItem.id,
      meta: { name, slug },
    });

    return NextResponse.json({ success: true, item: newItem }, { status: 201 });
  }
}

export async function DELETE(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const url = new URL(req.url);
  const type = url.searchParams.get("type");
  const id = url.searchParams.get("id");

  if (!id || (type !== "genre" && type !== "mood")) {
    return NextResponse.json(formatApiError("MISSING_PARAM", "Valid type and id are required"), { status: 400 });
  }

  try {
    if (type === "genre") await db.genre.delete({ where: { id } });
    else await db.mood.delete({ where: { id } });
  } catch {
    if (type === "genre") mockGenres = mockGenres.filter((g) => g.id !== id);
    else mockMoods = mockMoods.filter((m) => m.id !== id);
  }

  await logAuditAction({
    actorId: authResult.user.id,
    action: `${type.toUpperCase()}_DELETE`,
    targetType: type === "genre" ? "Genre" : "Mood",
    targetId: id,
  });

  await invalidateTaxonomyCache();

  return NextResponse.json({ success: true, message: `Removed ${type} '${id}'.` });
}
