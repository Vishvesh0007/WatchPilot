import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, hashToken, validatePasswordStrength } from "@/lib/password";
import { logAuditAction } from "@/lib/audit";
import { formatApiError } from "@/lib/validation";

const ConfirmSchema = z
  .object({
    token: z.string().trim().min(10, "Valid reset token required."),
    password: z.string().min(10, "Password must be at least 10 characters.").max(128),
  })
  .strict();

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

  const parsed = ConfirmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError(
        "VALIDATION_FAILED",
        parsed.error.issues[0]?.message || "Invalid reset payload."
      ),
      { status: 400 }
    );
  }

  const strength = validatePasswordStrength(parsed.data.password);
  if (!strength.valid) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", strength.message || "Weak password."),
      { status: 400 }
    );
  }

  const tokenHash = hashToken(parsed.data.token);

  try {
    const record = await db.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !record ||
      record.usedAt !== null ||
      record.expiresAt <= new Date() ||
      record.user.status !== "ACTIVE"
    ) {
      return NextResponse.json(
        formatApiError("INVALID_TOKEN", "This password reset link is invalid or has expired."),
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);

    await db.$transaction(async (tx) => {
      await tx.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });

      await tx.user.update({
        where: { id: record.userId },
        data: {
          passwordHash,
          sessionVersion: { increment: 1 },
        },
      });
    });

    await logAuditAction({
      actorId: record.userId,
      action: "PASSWORD_RESET_COMPLETE",
      targetType: "User",
      targetId: record.userId,
      meta: { email: record.user.email },
    });

    return NextResponse.json({
      success: true,
      message: "Your password has been updated. You can now sign in.",
    });
  } catch {
    return NextResponse.json(
      formatApiError("SERVICE_UNAVAILABLE", "Unable to reset password right now."),
      { status: 503 }
    );
  }
}
