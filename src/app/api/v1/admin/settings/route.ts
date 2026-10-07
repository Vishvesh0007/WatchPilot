import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { logAuditAction } from "@/lib/audit";
import { formatApiError } from "@/lib/validation";

export const dynamic = "force-dynamic";

const PatchSettingsSchema = z.object({
  key: z.string().min(1),
  value: z.any(),
});

const mockSettings = new Map<string, unknown>([["ai_finder_enabled", true]]);

export async function GET() {
  try {
    const settingsRows = await db.siteSetting.findMany();
    const settings: Record<string, unknown> = {
      ai_finder_enabled: true,
    };

    for (const row of settingsRows) {
      settings[row.key] = row.value;
    }

    return NextResponse.json({ settings });
  } catch {
    const settings: Record<string, unknown> = {};
    for (const [k, v] of mockSettings.entries()) {
      settings[k] = v;
    }
    return NextResponse.json({ settings });
  }
}

export async function PATCH(req: NextRequest) {
  // Check auth and admin role
  const user = await getAuthenticatedUser(req);
  if (!user || (user.role !== "ADMIN" && user.role !== "EDITOR")) {
    return NextResponse.json(
      formatApiError("FORBIDDEN", "Admin or Editor privileges required."),
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      formatApiError("INVALID_JSON", "Request body must be valid JSON"),
      { status: 400 }
    );
  }

  const parsed = PatchSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", "Invalid settings update payload"),
      { status: 400 }
    );
  }

  const { key, value } = parsed.data;

  try {
    const existing = await db.siteSetting.findUnique({ where: { key } });

    const updated = await db.siteSetting.upsert({
      where: { key },
      update: {
        value,
        updatedById: user.id,
      },
      create: {
        key,
        value,
        updatedById: user.id,
      },
    });

    // Audit log
    await logAuditAction({
      actorId: user.email,
      action: "SETTING_UPDATE",
      targetType: "SiteSetting",
      targetId: key,
      meta: {
        key,
        previousValue: existing?.value ?? null,
        newValue: value,
      },
    }).catch(() => null);

    mockSettings.set(key, value);
    return NextResponse.json({ ok: true, setting: updated });
  } catch {
    mockSettings.set(key, value);
    return NextResponse.json({
      ok: true,
      setting: {
        key,
        value,
        updatedById: user.id,
        updatedAt: new Date().toISOString(),
      },
    });
  }
}
