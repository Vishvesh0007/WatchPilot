import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";
import { db } from "./db";
import { z } from "zod";

const credentialsSchema = z
  .object({
    email: z.string().email(),
  })
  .strict();

export async function authorizeCredentials(credentials: unknown) {
  const parsed = credentialsSchema.safeParse(credentials);
  if (!parsed.success) return null;

  const { email } = parsed.data;

  try {
    let user = await db.user.findUnique({
      where: { email },
    });

    if (!user) {
      user = await db.user.create({
        data: {
          email,
          role: "USER",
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
    // Fail closed when database is unavailable
    return null;
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Email",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "you@example.com" },
      },
      authorize: authorizeCredentials,
    }),
  ],
  session: { strategy: "jwt" },
});
