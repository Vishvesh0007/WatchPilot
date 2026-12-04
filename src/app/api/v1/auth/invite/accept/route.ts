import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, hashToken, validatePasswordStrength } from "@/lib/password";
import { isPrimaryOwnerEmail, normalizeEmail } from "@/lib/owner";
import { logAuditAction } from "@/lib/audit";
import { formatApiError } from "@/lib/validation";

const AcceptInviteSchema = z
  .object({
    token: z.string().trim().min(10, "Invitation token is required."),
    email: z.string().trim().email("Please enter your invited email address."),
    password: z.string().min(10, "Password must be at least 10 characters.").max(128),
    displayName: z.string().trim().min(1).max(60).optional(),
  })
  .strict();

export async function GET(req: NextRequest) {
  const token = new URL(req.url).searchParams.get("token")?.trim();
  if (!token) {
    return NextResponse.json(
      formatApiError("MISSING_TOKEN", "Invitation token is required."),
      { status: 400 }
    );
  }

  try {
    const invite = await db.staffInvitation.findUnique({
      where: { tokenHash: hashToken(token) },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        expiresAt: true,
        usedAt: true,
        revokedAt: true,
      },
    });

    if (
      !invite ||
      invite.usedAt !== null ||
      invite.revokedAt !== null ||
      invite.expiresAt <= new Date()
    ) {
      return NextResponse.json(
        formatApiError("INVALID_INVITATION", "This invitation is invalid, used, or expired."),
        { status: 400 }
      );
    }

    return NextResponse.json({
      valid: true,
      name: invite.name,
      role: invite.role,
      expiresAt: invite.expiresAt,
    });
  } catch {
    return NextResponse.json(
      formatApiError("DB_UNAVAILABLE", "Unable to validate invitation right now."),
      { status: 503 }
    );
  }
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      formatApiError("INVALID_JSON", "Request body must be valid JSON."),
      { status: 400 }
    );
  }

  const parsed = AcceptInviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError(
        "VALIDATION_FAILED",
        parsed.error.issues[0]?.message || "Invalid invitation acceptance details."
      ),
      { status: 400 }
    );
  }

  const email = normalizeEmail(parsed.data.email);
  const strength = validatePasswordStrength(parsed.data.password);
  if (!strength.valid) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", strength.message || "Weak password."),
      { status: 400 }
    );
  }

  if (isPrimaryOwnerEmail(email)) {
    return NextResponse.json(
      formatApiError("FORBIDDEN", "Primary owner account cannot accept staff invitations."),
      { status: 403 }
    );
  }

  const tokenHash = hashToken(parsed.data.token);

  try {
    const invite = await db.staffInvitation.findUnique({
      where: { tokenHash },
    });

    if (
      !invite ||
      invite.usedAt !== null ||
      invite.revokedAt !== null ||
      invite.expiresAt <= new Date()
    ) {
      return NextResponse.json(
        formatApiError("INVALID_INVITATION", "This invitation is invalid, already used, or expired."),
        { status: 400 }
      );
    }

    if (normalizeEmail(invite.email) !== email) {
      return NextResponse.json(
        formatApiError("EMAIL_MISMATCH", "Email address does not match the invited address."),
        { status: 403 }
      );
    }

    if (invite.role !== "ADMIN" && invite.role !== "EDITOR") {
      return NextResponse.json(
        formatApiError("FORBIDDEN", "Invalid staff role on invitation."),
        { status: 403 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);

    const user = await db.$transaction(async (tx) => {
      await tx.staffInvitation.update({
        where: { id: invite.id },
        data: { usedAt: new Date() },
      });

      const existing = await tx.user.findUnique({ where: { email } });
      if (existing) {
        return tx.user.update({
          where: { id: existing.id },
          data: {
            passwordHash,
            displayName: parsed.data.displayName || invite.name || existing.displayName,
            role: invite.role,
            status: "ACTIVE",
            invitedById: invite.invitedById,
            sessionVersion: { increment: 1 },
          },
          select: { id: true, email: true, role: true },
        });
      }

      return tx.user.create({
        data: {
          email,
          displayName: parsed.data.displayName || invite.name || email.split("@")[0],
          passwordHash,
          role: invite.role,
          status: "ACTIVE",
          invitedById: invite.invitedById,
          region: "IN",
        },
        select: { id: true, email: true, role: true },
      });
    });

    await Promise.all([
      logAuditAction({
        actorId: user.id,
        action: "STAFF_INVITE_ACCEPTED",
        targetType: "StaffInvitation",
        targetId: invite.id,
        meta: { email: user.email, role: user.role },
      }),
      logAuditAction({
        actorId: invite.invitedById,
        action: "STAFF_ROLE_ASSIGNED",
        targetType: "User",
        targetId: user.id,
        meta: { email: user.email, role: user.role },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: `Invitation accepted. Your ${user.role} account is ready. Please sign in.`,
    });
  } catch {
    return NextResponse.json(
      formatApiError("DB_UNAVAILABLE", "Unable to accept invitation right now."),
      { status: 503 }
    );
  }
}
