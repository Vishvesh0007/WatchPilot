import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdminRole } from "@/lib/admin-auth";
import { logAuditAction } from "@/lib/audit";
import { formatApiError } from "@/lib/validation";

export const dynamic = "force-dynamic";

const PatchSettingsSchema = z.object({
  key: z.string().min(1),
  value: z.any(),
});

const defaultSettingsMap: Record<string, any> = {
  ai_finder_enabled: true,
  default_region: "IN",
  brand_name: "WatchPilot",
  takedown_email: "takedown@watchpilot.example",
  announcement_bar_enabled: false,
  announcement_bar_text: "",
  default_density: "comfortable",
};

const mockSettings = new Map<string, unknown>(Object.entries(defaultSettingsMap));

export async function GET(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["ADMIN", "EDITOR"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  try {
    const settingsRows = await db.siteSetting.findMany();
    const settings: Record<string, unknown> = { ...defaultSettingsMap };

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
  // STRICT RBAC: Site Settings changes strictly require ADMIN role (EDITOR & MODERATOR forbidden)
  const authResult = await requireAdminRole(req, ["ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { user } = authResult;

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

    await logAuditAction({
      actorId: user.id,
      action: "SETTING_UPDATE",
      targetType: "SiteSetting",
      targetId: key,
      meta: {
        key,
        previousValue: existing?.value ?? null,
        newValue: value,
      },
    });

    mockSettings.set(key, value);
    return NextResponse.json({ ok: true, setting: updated });
  } catch {
    mockSettings.set(key, value);

    await logAuditAction({
      actorId: user.id,
      action: "SETTING_UPDATE",
      targetType: "SiteSetting",
      targetId: key,
      meta: {
        key,
        newValue: value,
      },
    });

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
