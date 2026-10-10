import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminRole, getTwoFactorStatus, setupTwoFactorSecret, verifyTwoFactorCode } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";

export const dynamic = "force-dynamic";

const Verify2FASchema = z.object({
  code: z.string().min(6).max(6),
});

export async function GET(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["ADMIN", "EDITOR", "MODERATOR"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { user } = authResult;
  const status = getTwoFactorStatus(user.id);

  if (!status.enabled && !status.secret) {
    const setup = setupTwoFactorSecret(user.id);
    return NextResponse.json({
      enabled: false,
      secret: setup.secret,
      qrUrl: setup.qrCodePlaceholder,
    });
  }

  return NextResponse.json({
    enabled: status.enabled,
    secret: status.enabled ? undefined : status.secret,
  });
}

export async function POST(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["ADMIN", "EDITOR", "MODERATOR"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { user } = authResult;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(formatApiError("INVALID_JSON", "Invalid JSON payload"), { status: 400 });
  }

  const parsed = Verify2FASchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", "A 6-digit TOTP code is required."),
      { status: 400 }
    );
  }

  const isValid = verifyTwoFactorCode(user.id, parsed.data.code);
  if (!isValid) {
    return NextResponse.json(
      formatApiError("INVALID_TOTP", "Invalid two-factor authentication code."),
      { status: 400 }
    );
  }

  logAuditAction({
    actorId: user.id,
    action: "USER_ENABLE_2FA",
    targetType: "USER",
    targetId: user.id,
    meta: { status: "2FA_ENABLED" },
  });

  return NextResponse.json({
    success: true,
    message: "Two-factor authentication successfully verified and enabled.",
  });
}
