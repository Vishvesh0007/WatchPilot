import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";
import { db } from "./db";
import { verifyPassword } from "./password";
import { normalizeEmail, resolveEffectiveRole } from "./owner";
import { rateLimit } from "./rate-limit";
import { logAuditAction } from "./audit";
import { z } from "zod";

const credentialsSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(1),
  })
  .strict();

export async function authorizeCredentials(credentials: unknown) {
  const parsed = credentialsSchema.safeParse(credentials);
  if (!parsed.success) return null;

  const normalizedEmail = normalizeEmail(parsed.data.email);
  const { password } = parsed.data;

  // Throttle repeated failed attempts per account email
  try {
    const rl = await rateLimit(`login:${normalizedEmail}`, 8, 300);
    if (!rl.success) {
      await logAuditAction({
        action: "LOGIN_THROTTLED",
        targetType: "User",
        meta: { email: normalizedEmail },
      });
      return null;
    }
  } catch {
    // Non-fatal if cache rate limiter unavailable; continue to password verification
  }

  try {
    const user = await db.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || user.status !== "ACTIVE" || !user.passwordHash) {
      await logAuditAction({
        actorId: user?.id ?? "anonymous",
        action: "LOGIN_FAILED",
        targetType: "User",
        targetId: user?.id,
        meta: {
          email: normalizedEmail,
          reason: !user
            ? "unknown_account"
            : user.status !== "ACTIVE"
              ? `account_${user.status.toLowerCase()}`
              : "password_not_set",
        },
      });
      return null;
    }

    const passwordValid = await verifyPassword(password, user.passwordHash);
    if (!passwordValid) {
      await logAuditAction({
        actorId: user.id,
        action: "LOGIN_FAILED",
        targetType: "User",
        targetId: user.id,
        meta: { email: normalizedEmail, reason: "invalid_password" },
      });
      return null;
    }

    await db.user
      .update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      })
      .catch(() => undefined);

    return {
      id: user.id,
      email: user.email,
      name: user.displayName,
      role: resolveEffectiveRole(user.email, user.role),
      sessionVersion: user.sessionVersion,
      region: user.region,
    };
  } catch {
    // Fail closed when database is unavailable
    return null;
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "you@example.com" },
        password: { label: "Password", type: "password" },
      },
      authorize: authorizeCredentials,
    }),
  ],
  session: { strategy: "jwt" },
});
