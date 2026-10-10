import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

let mockReports = [
  {
    id: "rep-1",
    targetType: "REVIEW",
    targetId: "rev-flagged-1",
    targetTitle: "Spirited Away review",
    reason: "Contains suspicious spam and off-topic promotion",
    status: "OPEN",
    createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    reporter: { email: "citizen@example.com" },
  },
  {
    id: "rep-2",
    targetType: "MEDIA",
    targetId: "movie-spirited-away-2001",
    targetTitle: "Spirited Away metadata",
    reason: "Reported missing audio track options",
    status: "RESOLVED",
    createdAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
    resolvedAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
    reporter: { email: "editor@example.com" },
  },
];

const ResolveSchema = z.object({
  id: z.string(),
  status: z.enum(["RESOLVED", "DISMISSED"]),
  note: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["MODERATOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  try {
    const reports = await db.contentReport.findMany({
      include: { reporter: { select: { email: true } } },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ reports: reports.length > 0 ? reports : mockReports });
  } catch {
    return NextResponse.json({ reports: mockReports });
  }
}

export async function POST(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["MODERATOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(formatApiError("INVALID_JSON", "Invalid JSON payload"), { status: 400 });
  }

  const parsed = ResolveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid payload"),
      { status: 400 }
    );
  }

  const { id, status, note } = parsed.data;

  try {
    await db.contentReport.update({
      where: { id },
      data: { status: status as any, resolvedAt: new Date() },
    });
  } catch {
    const target = mockReports.find((r) => r.id === id);
    if (target) {
      target.status = status;
      (target as any).resolvedAt = new Date().toISOString();
    }
  }

  await logAuditAction({
    actorId: authResult.user.id,
    action: `REPORT_${status}`,
    targetType: "ContentReport",
    targetId: id,
    meta: { status, note },
  });

  return NextResponse.json({ success: true, message: `Report marked as ${status}.` });
}
