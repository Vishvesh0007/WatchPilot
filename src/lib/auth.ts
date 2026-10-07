import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";
import { db } from "./db";
import { z } from "zod";

const credentialsSchema = z.object({
  email: z.string().email(),
  role: z.enum(["USER", "MODERATOR", "EDITOR", "ADMIN"]).optional(),
});

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Email Magic Link / Mock",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "you@example.com" },
        role: { label: "Role (for local testing)", type: "text" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, role } = parsed.data;

        try {
          // Look up or create user for development
          let user = await db.user.findUnique({
            where: { email },
          });

          if (!user) {
            user = await db.user.create({
              data: {
                email,
                role: role ?? "USER",
                displayName: email.split("@")[0],
                region: "IN",
              },
            });
          }

          return {
            id: user.id,
            email: user.email,
            name: user.displayName,
            role: user.role,
            region: user.region,
          };
        } catch {
          // In case DB is not yet running locally, provide a fallback user object
          return {
            id: "mock-user-id",
            email,
            name: email.split("@")[0],
            role: role ?? (email.includes("admin") ? "ADMIN" : "USER"),
            region: "IN",
          };
        }
      },
    }),
  ],
  session: { strategy: "jwt" },
});
