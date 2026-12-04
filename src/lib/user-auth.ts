import { NextRequest } from "next/server";
import { auth } from "./auth";
import { db } from "./db";
import { isPrimaryOwnerEmail, resolveEffectiveRole } from "./owner";

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string | null;
  role: string;
  dbRole?: string;
  isOwner?: boolean;
  status?: string;
  region: string | null;
}

/**
 * Resolves the authenticated user strictly from the verified Auth.js session
 * and loads their current role, account status, and sessionVersion from PostgreSQL.
 * Fails closed if unauthenticated, suspended/revoked, stale sessionVersion, or DB error.
 */
export async function getAuthenticatedUser(_request?: NextRequest): Promise<AuthenticatedUser | null> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return null;
    }

    const dbUser = await db.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        status: true,
        sessionVersion: true,
        region: true,
      },
    });

    if (!dbUser || dbUser.status !== "ACTIVE") {
      return null;
    }

    const tokenSessionVersion = (session.user as { sessionVersion?: number }).sessionVersion;
    if (
      typeof tokenSessionVersion === "number" &&
      typeof dbUser.sessionVersion === "number" &&
      tokenSessionVersion !== dbUser.sessionVersion
    ) {
      return null;
    }

    const isOwner = isPrimaryOwnerEmail(dbUser.email);
    const effectiveRole = resolveEffectiveRole(dbUser.email, dbUser.role);

    return {
      id: dbUser.id,
      email: dbUser.email,
      displayName: dbUser.displayName,
      role: effectiveRole,
      dbRole: dbUser.role,
      isOwner,
      status: dbUser.status,
      region: dbUser.region,
    };
  } catch {
    return null;
  }
}

export async function getUserId(request?: NextRequest): Promise<string | null> {
  const user = await getAuthenticatedUser(request);
  return user?.id ?? null;
}


