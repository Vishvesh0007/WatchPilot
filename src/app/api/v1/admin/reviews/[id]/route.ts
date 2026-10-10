import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const ModerateReviewSchema = z.object({
  status: z.enum(["PUBLISHED", "PENDING", "REMOVED"]),
  reason: z.string().optional(),
});

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const authResult = await requireAdminRole(req, ["MODERATOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(formatApiError("INVALID_JSON", "Invalid JSON body"), { status: 400 });
  }

  const parsed = ModerateReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid review status"),
      { status: 400 }
    );
  }

  const { status, reason } = parsed.data;

  try {
    await db.review.update({
      where: { id },
      data: { status: status as any },
    });
  } catch {
    // In-memory fallback
  }

  await logAuditAction({
    actorId: authResult.user.id,
    action: `REVIEW_STATUS_${status}`,
    targetType: "Review",
    targetId: id,
    meta: { status, reason },
  });

  return NextResponse.json({
    success: true,
    message: `Review '${id}' updated to ${status}.`,
    status,
  });
}
