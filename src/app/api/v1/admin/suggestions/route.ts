import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";

export const dynamic = "force-dynamic";

// In-memory suggestions store
let mockSuggestions = [
  {
    id: "sug-1",
    title: "Suzume",
    year: 2022,
    type: "ANIME_MOVIE",
    reason: "Critically acclaimed Makoto Shinkai film released worldwide",
    submitterEmail: "user@example.com",
    status: "PENDING",
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "sug-2",
    title: "Monster",
    year: 2004,
    type: "ANIME_SERIES",
    reason: "Masterpiece psychological thriller anime series",
    submitterEmail: "animefan@example.com",
    status: "PENDING",
    createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "sug-3",
    title: "Perfect Blue",
    year: 1997,
    type: "ANIME_MOVIE",
    reason: "Satoshi Kon psychological thriller",
    submitterEmail: "filmlover@example.com",
    status: "APPROVED",
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

const ActionSchema = z.object({
  id: z.string(),
  action: z.enum(["approve", "reject"]),
  rejectionReason: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  return NextResponse.json({ suggestions: mockSuggestions });
}

export async function POST(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(formatApiError("INVALID_JSON", "Invalid JSON payload"), { status: 400 });
  }

  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid suggestion action"),
      { status: 400 }
    );
  }

  const { id, action, rejectionReason } = parsed.data;
  const target = mockSuggestions.find((s) => s.id === id);

  if (!target) {
    return NextResponse.json(formatApiError("NOT_FOUND", `Suggestion '${id}' not found`), { status: 404 });
  }

  if (action === "approve") {
    target.status = "APPROVED";
    await logAuditAction({
      actorId: authResult.user.id,
      action: "SUGGESTION_APPROVE",
      targetType: "TitleSuggestion",
      targetId: id,
      meta: { title: target.title, triggerImportJob: true },
    });
    return NextResponse.json({
      success: true,
      message: `Suggestion '${target.title}' approved and queued for metadata import.`,
      suggestion: target,
    });
  } else {
    target.status = "REJECTED";
    (target as any).rejectionReason = rejectionReason || "Out of catalog scope";
    await logAuditAction({
      actorId: authResult.user.id,
      action: "SUGGESTION_REJECT",
      targetType: "TitleSuggestion",
      targetId: id,
      meta: { title: target.title, reason: target.status },
    });
    return NextResponse.json({
      success: true,
      message: `Suggestion '${target.title}' rejected.`,
      suggestion: target,
    });
  }
}
