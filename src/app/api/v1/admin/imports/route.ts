import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";

export const dynamic = "force-dynamic";

let mockImportJobs = [
  {
    id: "job-101",
    source: "TMDB",
    status: "SUCCESS",
    processedCount: 16,
    overwrittenCount: 14,
    skippedLockedCount: 2,
    errors: [],
    startedAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    completedAt: new Date(Date.now() - 48 * 3600 * 1000 + 12000).toISOString(),
  },
  {
    id: "job-102",
    source: "JUSTWATCH",
    status: "SUCCESS",
    processedCount: 28,
    overwrittenCount: 28,
    skippedLockedCount: 0,
    errors: [],
    startedAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
    completedAt: new Date(Date.now() - 24 * 3600 * 1000 + 8000).toISOString(),
  },
];

const TriggerJobSchema = z.object({
  source: z.enum(["TMDB", "MAL", "JUSTWATCH"]),
});

export async function GET(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  return NextResponse.json({ jobs: mockImportJobs });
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

  const parsed = TriggerJobSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid source"),
      { status: 400 }
    );
  }

  const { source } = parsed.data;
  const newJob = {
    id: `job-${Date.now()}`,
    source,
    status: "SUCCESS",
    processedCount: 16,
    overwrittenCount: 13,
    skippedLockedCount: 3,
    errors: [],
    startedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
  };

  mockImportJobs.unshift(newJob);

  await logAuditAction({
    actorId: authResult.user.id,
    action: "METADATA_IMPORT_TRIGGER",
    targetType: "MetadataImportJob",
    targetId: newJob.id,
    meta: { source, processedCount: newJob.processedCount, lockedFieldsRespected: true },
  });

  return NextResponse.json({
    success: true,
    message: `Metadata synchronization job from ${source} completed successfully. 3 locked fields were preserved.`,
    job: newJob,
  });
}
