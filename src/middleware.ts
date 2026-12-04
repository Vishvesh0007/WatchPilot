import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";
import { NextResponse } from "next/server";

const { auth } = NextAuth(authConfig);

const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000;

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const userRole = (req.auth?.user as { role?: string })?.role;
  const isAdminRoute = nextUrl.pathname.startsWith("/admin");

  if (isAdminRoute) {
    // 1. Unauthenticated redirect
    if (!isLoggedIn) {
      const loginUrl = new URL("/login", nextUrl.origin);
      loginUrl.searchParams.set("callbackUrl", nextUrl.pathname);
      return NextResponse.redirect(loginUrl);
    }

    // 2. Idle session check (8 hours)
    const lastActiveCookie = req.cookies.get("wp_admin_last_active")?.value;
    const now = Date.now();
    if (lastActiveCookie) {
      const lastActive = parseInt(lastActiveCookie, 10);
      if (!isNaN(lastActive) && now - lastActive > EIGHT_HOURS_MS) {
        const loginUrl = new URL("/login", nextUrl.origin);
        loginUrl.searchParams.set("error", "SessionExpired");
        const res = NextResponse.redirect(loginUrl);
        res.cookies.delete("wp_admin_last_active");
        return res;
      }
    }

    // 3. Subpath role-based authorization
    const pathname = nextUrl.pathname;
    let allowedRoles = ["EDITOR", "MODERATOR", "ADMIN", "OWNER"];

    if (pathname.startsWith("/admin/staff")) {
      allowedRoles = ["OWNER"];
    } else if (pathname.startsWith("/admin/settings") || pathname.startsWith("/admin/providers")) {
      allowedRoles = ["ADMIN", "OWNER"];
    } else if (pathname.startsWith("/admin/moderation")) {
      allowedRoles = ["MODERATOR", "ADMIN", "OWNER"];
    } else if (
      pathname.startsWith("/admin/titles") ||
      pathname.startsWith("/admin/images") ||
      pathname.startsWith("/admin/availability") ||
      pathname.startsWith("/admin/landing-pages") ||
      pathname.startsWith("/admin/homepage") ||
      pathname.startsWith("/admin/banners") ||
      pathname.startsWith("/admin/taxonomy") ||
      pathname.startsWith("/admin/suggestions") ||
      pathname.startsWith("/admin/imports")
    ) {
      allowedRoles = ["EDITOR", "ADMIN", "OWNER"];
    }

    if (!userRole || !allowedRoles.includes(userRole)) {
      return new NextResponse(
        JSON.stringify({
          error: {
            code: "FORBIDDEN",
            message: `Access restricted: requires ${allowedRoles.join(" or ")} role.`,
          },
        }),
        {
          status: 403,
          headers: {
            "content-type": "application/json",
            "X-Robots-Tag": "noindex, nofollow",
          },
        }
      );
    }

    // Response with security headers & refreshed activity cookie
    const response = NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.cookies.set("wp_admin_last_active", String(now), {
      path: "/admin",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 28800, // 8 hours
    });
    return response;
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
