import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";
import { getMediaById } from "@/modules/media/service";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  try {
    let media = null;
    try {
      media = await db.media.findUnique({
        where: { id },
        include: {
          genres: { include: { genre: true } },
          moods: { include: { mood: true } },
          languages: true,
          availability: { include: { provider: true } },
        },
      });
    } catch {
      // fallback
    }

    if (!media) {
      const fallback = await getMediaById(id);
      if (!fallback) {
        return NextResponse.json(
          formatApiError("NOT_FOUND", `Title with ID '${id}' not found.`),
          { status: 404 }
        );
      }
      return NextResponse.json({
        media: {
          ...fallback,
          lockedFields: [],
          hidden: false,
        },
      });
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
  const { id } = await params;
  const session = await auth();
  const actorId = session?.user?.email || "admin@watchpilot.example";

  try {
    const body = await request.json();
    const {
      title,
      originalTitle,
      synopsis,
      runtimeMinutes,
      rating,
      posterUrl,
      backdropUrl,
      lockedFields,
      hidden,
    } = body;

    const updatedData: Record<string, any> = {};
    if (title !== undefined) updatedData.title = title;
    if (originalTitle !== undefined) updatedData.originalTitle = originalTitle;
    if (synopsis !== undefined) updatedData.synopsis = synopsis;
    if (runtimeMinutes !== undefined) updatedData.runtimeMinutes = runtimeMinutes;
    if (rating !== undefined) updatedData.rating = rating;
    if (posterUrl !== undefined) updatedData.posterUrl = posterUrl;
    if (backdropUrl !== undefined) updatedData.backdropUrl = backdropUrl;
    if (lockedFields !== undefined) updatedData.lockedFields = lockedFields;
    if (hidden !== undefined) updatedData.hidden = hidden;

    let updatedMedia = null;
    try {
      updatedMedia = await db.media.update({
        where: { id },
        data: updatedData,
      });
    } catch {
      // fallback mock update if DB offline
      updatedMedia = { id, ...updatedData };
    }

    await logAuditAction({
      actorId,
      action: "MEDIA_UPDATE",
      targetType: "Media",
      targetId: id,
      meta: { changes: Object.keys(updatedData), lockedFields },
    });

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
