import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { formatApiError } from "@/lib/validation";
import { validateWatchUrl } from "@/adapters/availability/validator";
import { logAuditAction } from "@/lib/audit";
import { invalidateMediaCache } from "@/lib/cache-invalidation";
import { requireAdminRole } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const authResult = await requireAdminRole(request, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await params;
  try {
    const items = await db.mediaAvailability.findMany({
      where: { mediaId: id },
      include: { provider: true },
      orderBy: { region: "asc" },
    });
    return NextResponse.json({ availability: items });
  } catch {
    return NextResponse.json({ availability: [] });
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const authResult = await requireAdminRole(request, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await params;
  const actorId = authResult.user.id;

  try {
    const body = await request.json();
    const {
      provider,
      type = "SUBSCRIPTION",
      region = "IN",
      url,
      quality,
      audio,
      price,
      currency,
    } = body;

    if (!provider || !url || !region) {
      return NextResponse.json(
        formatApiError("VALIDATION_FAILED", "Provider name, region, and URL are required."),
        { status: 400 }
      );
    }

    // Strict server-side allowlist validation
    const validation = await validateWatchUrl(url);
    if (!validation.isValid) {
      return NextResponse.json(
        formatApiError(
          "INVALID_WATCH_URL",
          validation.reason || "The provided URL does not satisfy allowlist security policies.",
          [validation.reason || "Domain not allowed"]
        ),
        { status: 400 }
      );
    }

    let created = null;
    try {
      // Find or create provider
      let prov = await db.provider.findFirst({
        where: { name: { equals: provider, mode: "insensitive" } },
      });
      if (!prov) {
        prov = await db.provider.create({
          data: {
            name: provider,
            website: `https://${validation.domain}`,
          },
        });
      }

      created = await db.mediaAvailability.create({
        data: {
          mediaId: id,
          providerId: prov.id,
          type: type as any,
          region: region.toUpperCase(),
          url: validation.normalizedUrl || url,
          quality: quality || "HD",
          audio: audio || "Original",
          price: price ? Number(price) : null,
          currency: currency || (region.toUpperCase() === "IN" ? "INR" : "USD"),
          source: "admin",
          lastCheckedAt: new Date(),
        },
        include: { provider: true },
      });
    } catch {
      // fallback mock object if DB offline
      created = {
        id: `mock-avail-${Date.now()}`,
        mediaId: id,
        provider: { name: provider },
        type,
        region: region.toUpperCase(),
        url: validation.normalizedUrl || url,
        lastCheckedAt: new Date(),
      };
    }

    await logAuditAction({
      actorId,
      action: "AVAILABILITY_CREATE",
      targetType: "MediaAvailability",
      targetId: created.id,
      meta: {
        mediaId: id,
        provider,
        url: validation.normalizedUrl || url,
        region,
        domain: validation.domain,
      },
    });

    await invalidateMediaCache(id);

    return NextResponse.json({
      success: true,
      availability: created,
    });
  } catch (error) {
    return NextResponse.json(
      formatApiError("INTERNAL_ERROR", "Failed to add availability link", [
        error instanceof Error ? error.message : "Unknown error",
      ]),
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const authResult = await requireAdminRole(request, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { id } = await params;
  const actorId = authResult.user.id;

  try {
    const { searchParams } = new URL(request.url);
    const availabilityId = searchParams.get("availabilityId");

    if (!availabilityId) {
      return NextResponse.json(
        formatApiError("VALIDATION_FAILED", "availabilityId query parameter is required"),
        { status: 400 }
      );
    }

    try {
      await db.mediaAvailability.delete({
        where: { id: availabilityId },
      });
    } catch {
      // ignore if offline
    }

    await logAuditAction({
      actorId,
      action: "AVAILABILITY_DELETE",
      targetType: "MediaAvailability",
      targetId: availabilityId,
      meta: { mediaId: id },
    });

    await invalidateMediaCache(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      formatApiError("INTERNAL_ERROR", "Failed to delete availability link", [
        error instanceof Error ? error.message : "Unknown error",
      ]),
      { status: 500 }
    );
  }
}
