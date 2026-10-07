import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: string }).role || "USER";
        token.region = (user as { region?: string }).region || "IN";
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token) {
        session.user.id = (token.id as string) || (token.sub as string);
        (session.user as { role?: string }).role = (token.role as string) || "USER";
        (session.user as { region?: string }).region = (token.region as string) || "IN";
      }
      return session;
    },
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isAdminRoute = nextUrl.pathname.startsWith("/admin");

      if (isAdminRoute) {
        if (!isLoggedIn) return false; // redirect to signIn page
        const userRole = (auth?.user as { role?: string })?.role;
        const allowedRoles = ["EDITOR", "MODERATOR", "ADMIN"];
        if (!userRole || !allowedRoles.includes(userRole)) {
          // Block regular USER
          return false;
        }
      }
      return true;
    },
  },
  providers: [], // Added in auth.ts
} satisfies NextAuthConfig;
