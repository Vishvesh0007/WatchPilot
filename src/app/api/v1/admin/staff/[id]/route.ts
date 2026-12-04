import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/admin-auth";
import { isPrimaryOwnerEmail } from "@/lib/owner";
import { logAuditAction } from "@/lib/audit";
import { formatApiError } from "@/lib/validation";

const StaffActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("change_role"),
    role: z.enum(["ADMIN", "EDITOR"]),
  }),
  z.object({ action: z.literal("suspend") }),
  z.object({ action: z.literal("reactivate") }),
  z.object({ action: z.literal("revoke") }),
  z.object({ action: z.literal("revoke_invite") }),
]);

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const authResult = await requireOwner(req);
  if (authResult.errorResponse) return authResult.errorResponse;
  const owner = authResult.user;

  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      formatApiError("INVALID_JSON", "Request body must be valid JSON."),
      { status: 400 }
    );
  }

  const parsed = StaffActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError(
        "VALIDATION_FAILED",
        parsed.error.issues[0]?.message || "Invalid staff operation payload."
      ),
      { status: 400 }
    );
  }

  const payload = parsed.data;

  try {
    if (payload.action === "revoke_invite") {
      const invite = await db.staffInvitation.findUnique({ where: { id } });
      if (!invite) {
        return NextResponse.json(
          formatApiError("NOT_FOUND", "Invitation not found."),
          { status: 404 }
        );
      }
      await db.staffInvitation.update({
        where: { id },
        data: { revokedAt: new Date() },
      });
      await logAuditAction({
        actorId: owner.id,
        action: "STAFF_INVITE_REVOKED",
        targetType: "StaffInvitation",
        targetId: id,
        meta: { email: invite.email, role: invite.role },
      });
      return NextResponse.json({ success: true, message: "Invitation revoked." });
    }

    const target = await db.user.findUnique({ where: { id } });
    if (!target) {
      return NextResponse.json(formatApiError("NOT_FOUND", "User not found."), { status: 404 });
    }

    if (target.id === owner.id || isPrimaryOwnerEmail(target.email)) {
      return NextResponse.json(
        formatApiError(
          "FORBIDDEN",
          "Primary owner account cannot be modified, demoted, suspended, or revoked."
        ),
        { status: 403 }
      );
    }

    if (payload.action === "change_role") {
      await db.user.update({
        where: { id },
        data: { role: payload.role, sessionVersion: { increment: 1 } },
      });
      await logAuditAction({
        actorId: owner.id,
        action: "STAFF_ROLE_CHANGED",
        targetType: "User",
        targetId: id,
        meta: { email: target.email, previousRole: target.role, newRole: payload.role },
      });
      return NextResponse.json({
        success: true,
        message: `Updated role for ${target.email} to ${payload.role}.`,
      });
    }

    if (payload.action === "suspend") {
      await db.user.update({
        where: { id },
        data: { status: "SUSPENDED", sessionVersion: { increment: 1 } },
      });
      await logAuditAction({
        actorId: owner.id,
        action: "STAFF_SUSPENDED",
        targetType: "User",
        targetId: id,
        meta: { email: target.email },
      });
      return NextResponse.json({
        success: true,
        message: `Suspended staff account ${target.email}.`,
      });
    }

    if (payload.action === "reactivate") {
      await db.user.update({
        where: { id },
        data: { status: "ACTIVE" },
      });
      await logAuditAction({
        actorId: owner.id,
        action: "STAFF_REACTIVATED",
        targetType: "User",
        targetId: id,
        meta: { email: target.email },
      });
      return NextResponse.json({
        success: true,
        message: `Reactivated staff account ${target.email}.`,
      });
    }

    // action === "revoke"
    await db.user.update({
      where: { id },
      data: {
        role: "USER",
        status: "REVOKED",
        sessionVersion: { increment: 1 },
      },
    });
    await logAuditAction({
      actorId: owner.id,
      action: "STAFF_ACCESS_REVOKED",
      targetType: "User",
      targetId: id,
      meta: { email: target.email, previousRole: target.role },
    });
    return NextResponse.json({
      success: true,
      message: `Revoked staff access and invalidated active sessions for ${target.email}.`,
    });
  } catch {
    return NextResponse.json(
      formatApiError("DB_UNAVAILABLE", "Unable to update staff record."),
      { status: 503 }
    );
  }
}
