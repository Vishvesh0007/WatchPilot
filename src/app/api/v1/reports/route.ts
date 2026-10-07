import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { submitContentReport } from "@/modules/user/service";
import { formatApiError } from "@/lib/validation";
import { sanitizeText } from "@/lib/sanitizer";
import { z } from "zod";

export const dynamic = "force-dynamic";

const reportSchema = z.object({
  targetType: z.enum(["REVIEW", "MEDIA", "OTHER"]),
  targetId: z.string().min(1, "Target ID is required"),
  reason: z.string().min(5, "Reason must be at least 5 characters").max(1000, "Reason is too long"),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json();
    const parsed = reportSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid report data"), {
        status: 400,
      });
    }

    const { targetType, targetId, reason } = parsed.data;
    const user = await getAuthenticatedUser(request);

    const report = await submitContentReport({
      targetType,
      targetId,
      reason: sanitizeText(reason),
      reporterId: user?.id,
    });

    return NextResponse.json({ success: true, report }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(formatApiError("INTERNAL_ERROR", err.message || "Failed to submit report."), { status: 500 });
  }
}
