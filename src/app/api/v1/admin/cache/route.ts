import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminRole } from "@/lib/admin-auth";
import { cache } from "@/lib/cache";
import { CACHE_TTLS } from "@/lib/cache-config";
import {
  invalidateHomepageCache,
  invalidateMediaCache,
  invalidateTaxonomyCache,
} from "@/lib/cache-invalidation";
import { logAuditAction } from "@/lib/audit";
import { formatApiError } from "@/lib/validation";

export const dynamic = "force-dynamic";

const InvalidateSchema = z.object({
  scope: z.enum(["media", "homepage", "taxonomy"]),
  mediaId: z.string().min(1).optional(),
});

export async function GET(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  return NextResponse.json(
    {
      diagnostics: cache.getDiagnostics(),
      ttlsSeconds: CACHE_TTLS,
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}

export async function POST(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(formatApiError("INVALID_JSON", "Invalid JSON body"), { status: 400 });
  }

  const parsed = InvalidateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid scope"),
      { status: 400 }
    );
  }

  const { scope, mediaId } = parsed.data;

  if (scope === "media") {
    await invalidateMediaCache(mediaId);
  } else if (scope === "homepage") {
    await invalidateHomepageCache();
  } else {
    await invalidateTaxonomyCache();
  }

  await logAuditAction({
    actorId: authResult.user.id,
    action: "CACHE_INVALIDATE",
    targetType: "Cache",
    targetId: mediaId || scope,
    meta: { scope, mediaId: mediaId ?? null },
  });

  return NextResponse.json({
    success: true,
    scope,
    diagnostics: cache.getDiagnostics(),
  });
}
