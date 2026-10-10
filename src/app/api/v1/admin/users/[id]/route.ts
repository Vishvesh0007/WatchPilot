import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const UserUpdateSchema = z.object({
  role: z.enum(["USER", "MODERATOR", "EDITOR", "ADMIN"]).optional(),
  action: z.enum(["warn", "suspend", "reinstate"]).optional(),
  reason: z.string().optional(),
});

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(formatApiError("INVALID_JSON", "Invalid JSON body"), { status: 400 });
  }

  const parsed = UserUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid payload"),
      { status: 400 }
    );
  }

  const { role, action, reason } = parsed.data;

  // Role changes require ADMIN
  if (role) {
    const authResult = await requireAdminRole(req, ["ADMIN"]);
    if (authResult.errorResponse) return authResult.errorResponse;

    try {
      await db.user.update({
        where: { id },
        data: { role: role as Role },
      });
    } catch {
      //
    }

    await logAuditAction({
      actorId: authResult.user.id,
      action: "USER_ROLE_CHANGE",
      targetType: "User",
      targetId: id,
      meta: { newRole: role },
    });

    return NextResponse.json({ success: true, message: `User '${id}' role updated to ${role}.` });
  }

  // Warn/suspend actions require MODERATOR or ADMIN
  if (action) {
    const authResult = await requireAdminRole(req, ["MODERATOR", "ADMIN"]);
    if (authResult.errorResponse) return authResult.errorResponse;

    await logAuditAction({
      actorId: authResult.user.id,
      action: `USER_${action.toUpperCase()}`,
      targetType: "User",
      targetId: id,
      meta: { action, reason },
    });

    return NextResponse.json({
      success: true,
      message: `User '${id}' action '${action}' recorded with reason: ${reason || "Policy violation"}.`,
    });
  }

  return NextResponse.json({ success: true });
}
