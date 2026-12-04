import { env } from "./env";

export type EffectiveRole = "USER" | "MODERATOR" | "EDITOR" | "ADMIN" | "OWNER";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isPrimaryOwnerEmail(email?: string | null): boolean {
  if (!email || !env.WATCHPILOT_OWNER_EMAIL) return false;
  return normalizeEmail(email) === normalizeEmail(env.WATCHPILOT_OWNER_EMAIL);
}

export function resolveEffectiveRole(email: string, dbRole: string): EffectiveRole {
  if (isPrimaryOwnerEmail(email)) {
    return "OWNER";
  }
  if (
    dbRole === "ADMIN" ||
    dbRole === "EDITOR" ||
    dbRole === "MODERATOR" ||
    dbRole === "USER"
  ) {
    return dbRole;
  }
  return "USER";
}
