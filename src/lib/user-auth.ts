import { NextRequest } from "next/server";
import { auth } from "./auth";
import { db } from "./db";

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string | null;
  role: string;
  region: string | null;
}

/**
 * Resolves the authenticated user strictly from the verified Auth.js session
 * and loads their current role from PostgreSQL. Fails closed if unauthenticated
 * or if the database cannot verify the user.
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
        region: true,
      },
    });

    if (!dbUser) {
      return null;
    }

    return {
      id: dbUser.id,
      email: dbUser.email,
      displayName: dbUser.displayName,
      role: dbUser.role,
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


