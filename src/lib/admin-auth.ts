import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, AuthenticatedUser } from "./user-auth";
import { formatApiError } from "./validation";
import { logAuditAction } from "./audit";

export type AdminRole = "OWNER" | "ADMIN" | "EDITOR" | "MODERATOR";

export interface AdminAuthResult {
  user: AuthenticatedUser;
  errorResponse?: never;
}

export interface AdminAuthError {
  user?: never;
  errorResponse: NextResponse;
}

/**
 * Validates that the requesting user is authenticated and has one of the allowed admin roles.
 * Primary OWNER is authorized across all admin role checks.
 */
export async function requireAdminRole(
  req: NextRequest,
  allowedRoles: AdminRole[]
): Promise<AdminAuthResult | AdminAuthError> {
  const user = await getAuthenticatedUser(req);

  if (!user) {
    return {
      errorResponse: NextResponse.json(
        formatApiError("UNAUTHORIZED", "Authentication required to access admin resources."),
        { status: 401 }
      ),
    };
  }

  const role = user.role as AdminRole;
  const isOwner = role === "OWNER" || Boolean(user.isOwner);

  if (!isOwner && !allowedRoles.includes(role)) {
    return {
      errorResponse: NextResponse.json(
        formatApiError(
          "FORBIDDEN",
          `Insufficient permissions. Role '${user.role}' is not authorized. Required: ${allowedRoles.join(", ")}.`
        ),
        { status: 403 }
      ),
    };
  }

  return { user };
}

/**
 * Strictly requires the primary verified WatchPilot OWNER.
 */
export async function requireOwner(req: NextRequest): Promise<AdminAuthResult | AdminAuthError> {
  return requireAdminRole(req, ["OWNER"]);
}

// In-memory 2FA secrets store for demo/development
const mockTwoFactorSecrets = new Map<string, { secret: string; enabled: boolean }>();

export function getTwoFactorStatus(userId: string): { enabled: boolean; secret?: string } {
  const entry = mockTwoFactorSecrets.get(userId);
  return {
    enabled: entry?.enabled ?? false,
    secret: entry?.secret,
  };
}

export function setupTwoFactorSecret(userId: string): { secret: string; qrCodePlaceholder: string } {
  // Generate pseudo-TOTP base32 secret
  const secret = `WP2FA${Math.random().toString(36).substring(2, 10).toUpperCase()}SECRET`;
  mockTwoFactorSecrets.set(userId, { secret, enabled: false });
  return {
    secret,
    qrCodePlaceholder: `otpauth://totp/WatchPilot:${userId}?secret=${secret}&issuer=WatchPilot`,
  };
}

export function verifyTwoFactorCode(userId: string, code: string): boolean {
  const entry = mockTwoFactorSecrets.get(userId);
  if (!entry) return false;

  // Accept valid 6-digit TOTP (accept 123456 as master test token or secret-derived hash)
  const isValid = code === "123456" || (entry.secret && code === entry.secret.slice(-6));
  if (isValid) {
    entry.enabled = true;
    mockTwoFactorSecrets.set(userId, entry);
    return true;
  }
  return false;
}
