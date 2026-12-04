import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminRole, requireOwner } from "@/lib/admin-auth";
import { isPrimaryOwnerEmail } from "@/lib/owner";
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

  // Role changes strictly require primary OWNER (non-owner ADMINs cannot change roles)
  if (role) {
    const authResult = await requireOwner(req);
    if (authResult.errorResponse) return authResult.errorResponse;

    if (id === authResult.user.id) {
      return NextResponse.json(
        formatApiError("FORBIDDEN", "Administrators cannot change their own role."),
        { status: 403 }
      );
    }

    try {
      const targetUser = await db.user.findUnique({ where: { id } });
      if (!targetUser) {
        return NextResponse.json(
          formatApiError("NOT_FOUND", `User '${id}' not found.`),
          { status: 404 }
        );
      }

      if (isPrimaryOwnerEmail(targetUser.email)) {
        return NextResponse.json(
          formatApiError("FORBIDDEN", "Primary owner account cannot be modified."),
          { status: 403 }
        );
      }

      await db.user.update({
        where: { id },
        data: { role: role as Role, sessionVersion: { increment: 1 } },
      });

      await logAuditAction({
        actorId: authResult.user.id,
        action: "USER_ROLE_CHANGE",
        targetType: "User",
        targetId: id,
        meta: { previousRole: targetUser.role, newRole: role },
      });

      return NextResponse.json({
        success: true,
        message: `User '${id}' role updated to ${role}.`,
      });
    } catch {
      return NextResponse.json(
        formatApiError("DB_UNAVAILABLE", "Unable to update user role right now."),
        { status: 503 }
      );
    }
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
