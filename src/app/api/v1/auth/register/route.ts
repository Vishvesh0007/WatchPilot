import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, validatePasswordStrength } from "@/lib/password";
import { normalizeEmail } from "@/lib/owner";
import { rateLimit } from "@/lib/rate-limit";
import { logAuditAction } from "@/lib/audit";
import { formatApiError } from "@/lib/validation";

const RegisterSchema = z
  .object({
    email: z.string().trim().email("Please provide a valid email address."),
    password: z.string().min(10, "Password must be at least 10 characters.").max(128),
    displayName: z.string().trim().min(1).max(60).optional(),
  })
  .strict();

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      formatApiError("INVALID_JSON", "Request body must be valid JSON."),
      { status: 400 }
    );
  }

  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError(
        "VALIDATION_FAILED",
        parsed.error.issues[0]?.message || "Invalid registration details."
      ),
      { status: 400 }
    );
  }

  const email = normalizeEmail(parsed.data.email);
  const strength = validatePasswordStrength(parsed.data.password);
  if (!strength.valid) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", strength.message || "Weak password."),
      { status: 400 }
    );
  }

  try {
    const rl = await rateLimit(`register:${email}`, 5, 300);
    if (!rl.success) {
      return NextResponse.json(
        formatApiError("RATE_LIMITED", "Too many registration attempts. Try again later."),
        { status: 429 }
      );
    }

    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        formatApiError(
          "REGISTRATION_FAILED",
          "Unable to complete registration with those credentials."
        ),
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);

    const created = await db.user.create({
      data: {
        email,
        passwordHash,
        displayName: parsed.data.displayName || email.split("@")[0],
        role: "USER",
        status: "ACTIVE",
        region: "IN",
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
      },
    });

    await logAuditAction({
      actorId: created.id,
      action: "USER_REGISTERED",
      targetType: "User",
      targetId: created.id,
      meta: { role: "USER" },
    });

    return NextResponse.json(
      {
        success: true,
        user: {
          id: created.id,
          email: created.email,
          displayName: created.displayName,
          role: created.role,
        },
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      formatApiError("SERVICE_UNAVAILABLE", "Unable to register account right now."),
      { status: 503 }
    );
  }
}
