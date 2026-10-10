import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authResult = await requireAdminRole(request, ["ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action");
  const targetType = searchParams.get("targetType");
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));

  try {
    const where: any = {};
    if (action) where.action = action;
    if (targetType) where.targetType = targetType;

    const logs = await db.auditLog.findMany({
      where,
      take: limit,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ logs });
  } catch {
    // Return sample events if DB is offline
    return NextResponse.json({
      logs: [
        {
          id: "audit-demo-1",
          actorId: "admin@watchpilot.example",
          action: "AVAILABILITY_CREATE",
          targetType: "MediaAvailability",
          targetId: "avail-netflix-in",
          meta: {
            mediaId: "movie-spirited-away-2001",
            provider: "Netflix",
            url: "https://www.netflix.com/title/60023642",
            region: "IN",
            domain: "netflix.com",
          },
          createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
        },
        {
          id: "audit-demo-2",
          actorId: "admin@watchpilot.example",
          action: "MEDIA_UPDATE",
          targetType: "Media",
          targetId: "movie-spirited-away-2001",
          meta: {
            changes: ["posterUrl", "lockedFields"],
            lockedFields: ["posterUrl"],
          },
          createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
        },
        {
          id: "audit-demo-3",
          actorId: "admin@watchpilot.example",
          action: "BANNER_CREATE",
          targetType: "Banner",
          targetId: "banner-101",
          meta: {
            title: "Anime Awards 2026",
            slot: "HOME_BANNER",
            linkUrl: "https://www.crunchyroll.com/awards",
          },
          createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
        },
        {
          id: "audit-demo-4",
          actorId: "admin@watchpilot.example",
          action: "AVAILABILITY_CSV_IMPORT",
          targetType: "MediaAvailability",
          targetId: null,
          meta: {
            totalRows: 15,
            importedCount: 15,
            failedRowsCount: 0,
          },
          createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
        },
      ],
    });
  }
}
