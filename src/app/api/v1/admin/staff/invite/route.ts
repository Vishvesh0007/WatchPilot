import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireOwner } from "@/lib/admin-auth";
import { isPrimaryOwnerEmail, normalizeEmail } from "@/lib/owner";
import { generateSecureToken, hashToken } from "@/lib/password";
import { sendSecurityEmail } from "@/lib/email";
import { logAuditAction } from "@/lib/audit";
import { formatApiError } from "@/lib/validation";

const InviteStaffSchema = z
  .object({
    email: z.string().trim().email("Valid email address is required."),
    name: z.string().trim().min(1).max(60).optional(),
    role: z.enum(["ADMIN", "EDITOR"]),
  })
  .strict();

export async function POST(req: NextRequest) {
  const authResult = await requireOwner(req);
  if (authResult.errorResponse) return authResult.errorResponse;
  const owner = authResult.user;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      formatApiError("INVALID_JSON", "Request body must be valid JSON."),
      { status: 400 }
    );
  }

  const parsed = InviteStaffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError(
        "VALIDATION_FAILED",
        parsed.error.issues[0]?.message || "Invalid invitation payload."
      ),
      { status: 400 }
    );
  }

  const email = normalizeEmail(parsed.data.email);
  const { name, role } = parsed.data;

  if (isPrimaryOwnerEmail(email)) {
    return NextResponse.json(
      formatApiError("FORBIDDEN", "Cannot invite or reassign the primary owner email."),
      { status: 403 }
    );
  }

  try {
    const rawToken = generateSecureToken();
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    const invitation = await db.$transaction(async (tx) => {
      await tx.staffInvitation.updateMany({
        where: { email, usedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      return tx.staffInvitation.create({
        data: {
          email,
          name: name || null,
          role,
          tokenHash,
          expiresAt,
          invitedById: owner.id,
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          expiresAt: true,
          createdAt: true,
        },
      });
    });

    const inviteUrl = `${env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/invite/accept?token=${encodeURIComponent(rawToken)}`;
    const emailRes = await sendSecurityEmail({
      to: email,
      subject: `WatchPilot — You are invited as ${role}`,
      text: `You have been invited to join WatchPilot staff with role ${role}. Accept and set your password within 24 hours: ${inviteUrl}`,
      html: `<p>You have been invited to join WatchPilot staff as <strong>${role}</strong>.</p><p>Set your password within 24 hours: <a href="${inviteUrl}">${inviteUrl}</a></p>`,
    });

    await logAuditAction({
      actorId: owner.id,
      action: "STAFF_INVITE_CREATED",
      targetType: "StaffInvitation",
      targetId: invitation.id,
      meta: {
        email,
        role,
        expiresAt: invitation.expiresAt.toISOString(),
        emailSent: emailRes.sent,
      },
    });

    return NextResponse.json(
      {
        success: true,
        invitation,
        emailSent: emailRes.sent,
        emailConfigured: emailRes.configured,
        message: emailRes.sent
          ? `Invitation sent to ${email}.`
          : `Invitation created for ${email}, but email delivery is not configured (${emailRes.reason}). Configure EMAIL_SERVER and EMAIL_FROM to deliver links automatically.`,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      formatApiError("DB_UNAVAILABLE", "Unable to create staff invitation."),
      { status: 503 }
    );
  }
}
