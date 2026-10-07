import { NextRequest } from "next/server";
import { auth } from "./auth";

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string | null;
  role: string;
  region: string | null;
}

export async function getAuthenticatedUser(request?: NextRequest): Promise<AuthenticatedUser | null> {
  // 1. Check NextAuth session
  try {
    const session = await auth();
    if (session?.user?.id) {
      return {
        id: session.user.id,
        email: session.user.email || "user@watchpilot.example",
        displayName: session.user.name || null,
        role: (session.user as any).role || "USER",
        region: (session.user as any).region || "IN",
      };
    }
  } catch {
    // Session check failed or DB unreachable
  }

  // 2. Check test/header overrides (e.g. for vitest/playwright API testing)
  if (request) {
    const headerUserId = request.headers.get("x-user-id");
    if (headerUserId) {
      return {
        id: headerUserId,
        email: request.headers.get("x-user-email") || `${headerUserId}@watchpilot.example`,
        displayName: headerUserId,
        role: request.headers.get("x-user-role") || "USER",
        region: "IN",
      };
    }

    // 3. Optional bearer token or cookie fallback for local dev demo
    const cookie = request.cookies.get("wp_demo_user");
    if (cookie?.value) {
      return {
        id: cookie.value,
        email: "demo@watchpilot.org",
        displayName: "Demo Explorer",
        role: "USER",
        region: "IN",
      };
    }
  }

  // Fallback in non-production local development
  if (process.env.NODE_ENV !== "production") {
    if (request?.headers?.get("x-unauthenticated") === "true") {
      return null;
    }
    return {
      id: "mock-user-id",
      email: "demo@watchpilot.org",
      displayName: "Demo Explorer",
      role: "USER",
      region: "IN",
    };
  }

  return null;
}

export async function getUserId(request?: NextRequest): Promise<string | null> {
  const user = await getAuthenticatedUser(request);
  return user?.id ?? null;
}


