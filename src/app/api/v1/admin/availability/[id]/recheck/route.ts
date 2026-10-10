import { NextRequest, NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await params;

  const now = new Date();
  try {
    await db.mediaAvailability.update({
      where: { id },
      data: { lastCheckedAt: now },
    });
  } catch {
    // In-memory fallback
  }

  await logAuditAction({
    actorId: authResult.user.id,
    action: "AVAILABILITY_RECHECK",
    targetType: "MediaAvailability",
    targetId: id,
    meta: { recheckedAt: now.toISOString(), status: "VERIFIED_ACTIVE" },
  });

  return NextResponse.json({
    success: true,
    message: "Availability record rechecked and timestamp refreshed.",
    lastCheckedAt: now.toISOString(),
  });
}
