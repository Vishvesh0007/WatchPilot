import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";
import { NextResponse } from "next/server";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const userRole = (req.auth?.user as { role?: string })?.role;
  const isAdminRoute = nextUrl.pathname.startsWith("/admin");

  if (isAdminRoute) {
    if (!isLoggedIn) {
      const loginUrl = new URL("/login", nextUrl.origin);
      loginUrl.searchParams.set("callbackUrl", nextUrl.pathname);
      return NextResponse.redirect(loginUrl);
    }

    const allowedRoles = ["EDITOR", "MODERATOR", "ADMIN"];
    if (!userRole || !allowedRoles.includes(userRole)) {
      return new NextResponse(
        JSON.stringify({
          error: {
            code: "FORBIDDEN",
            message: "Access restricted: requires EDITOR, MODERATOR, or ADMIN role.",
          },
        }),
        {
          status: 403,
          headers: { "content-type": "application/json" },
        }
      );
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
