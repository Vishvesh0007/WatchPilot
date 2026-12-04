import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { generateSecureToken, hashToken } from "@/lib/password";
import { normalizeEmail } from "@/lib/owner";
import { sendSecurityEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import { logAuditAction } from "@/lib/audit";
import { formatApiError } from "@/lib/validation";

const RequestSchema = z
  .object({
    email: z.string().trim().email("Valid email address required."),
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

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", "Please provide a valid email address."),
      { status: 400 }
    );
  }

  const email = normalizeEmail(parsed.data.email);

  try {
    const rl = await rateLimit(`pwreset:${email}`, 5, 600);
    if (!rl.success) {
      return NextResponse.json({
        success: true,
        message: "If an active account exists for that email, reset instructions have been sent.",
      });
    }

    const user = await db.user.findUnique({ where: { email } });

    await logAuditAction({
      actorId: user?.id ?? "anonymous",
      action: "PASSWORD_RESET_REQUEST",
      targetType: "User",
      targetId: user?.id,
      meta: { email },
    });

    if (user && user.status === "ACTIVE") {
      const rawToken = generateSecureToken();
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await db.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      const resetUrl = `${env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")}/reset-password?token=${encodeURIComponent(rawToken)}`;
      const emailRes = await sendSecurityEmail({
        to: user.email,
        subject: "WatchPilot — Set or Reset Your Password",
        text: `Use this single-use link within 1 hour to set your WatchPilot password: ${resetUrl}`,
        html: `<p>Use this single-use link within 1 hour to set or reset your WatchPilot password:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
      });

      if (!emailRes.configured) {
        return NextResponse.json({
          success: true,
          emailConfigured: false,
          message:
            "If an active account exists for that email, reset instructions are queued. Email delivery is not configured on this server (EMAIL_SERVER/EMAIL_FROM).",
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: "If an active account exists for that email, reset instructions have been sent.",
    });
  } catch {
    return NextResponse.json(
      formatApiError("SERVICE_UNAVAILABLE", "Unable to process password reset request."),
      { status: 503 }
    );
  }
}
