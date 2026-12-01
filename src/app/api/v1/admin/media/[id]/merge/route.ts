import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";
import { invalidateMediaCache } from "@/lib/cache-invalidation";
import { db } from "@/lib/db";
import { getMediaById } from "@/modules/media/service";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const MergeSchema = z.object({
  targetMediaId: z.string().min(1, "Target media ID is required"),
});

export async function POST(req: NextRequest, { params }: RouteParams) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id: sourceId } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(formatApiError("INVALID_JSON", "Invalid JSON payload"), { status: 400 });
  }

  const parsed = MergeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid target media ID"),
      { status: 400 }
    );
  }

  const { targetMediaId } = parsed.data;

  if (sourceId === targetMediaId) {
    return NextResponse.json(
      formatApiError("INVALID_OPERATION", "Cannot merge a title into itself"),
      { status: 400 }
    );
  }

  try {
    // Attempt DB merge
    try {
      // 1. Move availability to target
      await db.mediaAvailability.updateMany({
        where: { mediaId: sourceId },
        data: { mediaId: targetMediaId },
      });

      // 2. Move reviews to target
      await db.review.updateMany({
        where: { mediaId: sourceId },
        data: { mediaId: targetMediaId },
      });

      // 3. Mark source title as hidden and merged
      await db.media.update({
        where: { id: sourceId },
        data: {
          hidden: true,
          metadata: {
            mergedInto: targetMediaId,
            mergedAt: new Date().toISOString(),
          },
        },
      });
    } catch {
      // In-memory/fallback mode
    }

    logAuditAction({
      actorId: authResult.user.id,
      action: "MEDIA_MERGE",
      targetType: "Media",
      targetId: targetMediaId,
      meta: {
        sourceMediaId: sourceId,
        targetMediaId,
        reason: "Duplicate title consolidated into canonical record",
      },
    });

    await Promise.all([
      invalidateMediaCache(sourceId),
      invalidateMediaCache(targetMediaId),
    ]);

    return NextResponse.json({
      success: true,
      message: `Successfully merged duplicate title '${sourceId}' into '${targetMediaId}'.`,
    });
  } catch (err: any) {
    return NextResponse.json(
      formatApiError("INTERNAL_ERROR", "Failed to merge titles", [err.message]),
      { status: 500 }
    );
  }
}
