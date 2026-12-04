import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/admin-auth";
import { isPrimaryOwnerEmail, resolveEffectiveRole } from "@/lib/owner";
import { formatApiError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authResult = await requireOwner(req);
  if (authResult.errorResponse) return authResult.errorResponse;

  try {
    const now = new Date();
    const [users, invitations, auditLogs] = await Promise.all([
      db.user.findMany({
        select: {
          id: true,
          email: true,
          displayName: true,
          role: true,
          status: true,
          createdAt: true,
          lastLoginAt: true,
        },
        orderBy: { createdAt: "asc" },
      }),
      db.staffInvitation.findMany({
        where: {
          usedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          expiresAt: true,
          createdAt: true,
          invitedBy: { select: { email: true, displayName: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      db.auditLog.findMany({
        where: {
          OR: [
            { action: { startsWith: "STAFF_" } },
            { action: { startsWith: "LOGIN_" } },
            { action: { startsWith: "PASSWORD_RESET_" } },
            { action: "USER_ROLE_CHANGE" },
          ],
        },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
    ]);

    const staffUsers = users
      .filter(
        (u) =>
          isPrimaryOwnerEmail(u.email) ||
          u.role !== "USER" ||
          u.status !== "ACTIVE"
      )
      .map((u) => {
        const isOwner = isPrimaryOwnerEmail(u.email);
        return {
          id: u.id,
          email: u.email,
          displayName: u.displayName,
          role: resolveEffectiveRole(u.email, u.role),
          dbRole: u.role,
          status: u.status,
          isOwner,
          createdAt: u.createdAt,
          lastLoginAt: u.lastLoginAt,
        };
      });

    const summary = {
      totalStaff: staffUsers.length,
      adminCount: staffUsers.filter((s) => s.role === "ADMIN" && s.status === "ACTIVE").length,
      editorCount: staffUsers.filter((s) => s.role === "EDITOR" && s.status === "ACTIVE").length,
      pendingInvitations: invitations.length,
      suspendedCount: staffUsers.filter((s) => s.status === "SUSPENDED").length,
    };

    return NextResponse.json(
      {
        summary,
        staff: staffUsers,
        invitations,
        auditLogs,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json(
      formatApiError("DB_UNAVAILABLE", "Unable to load staff management records."),
      { status: 503 }
    );
  }
}
