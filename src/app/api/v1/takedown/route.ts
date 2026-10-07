import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { formatApiError } from "@/lib/validation";
import { validateZeroUrlText, sanitizeText } from "@/lib/sanitizer";
import { rateLimit } from "@/lib/rate-limit";
import { logAuditAction } from "@/lib/audit";

export const dynamic = "force-dynamic";

const takedownSchema = z.object({
  claimantName: z.string().min(2, "Name must be at least 2 characters").max(100),
  claimantEmail: z.string().email("Valid email is required"),
  organization: z.string().max(100).optional(),
  workTitle: z.string().min(2, "Title of copyrighted work is required").max(200),
  infringingUrl: z.string().min(5, "WatchPilot URL is required").max(500),
  description: z.string().min(10, "Description must be at least 10 characters").max(2000),
  goodFaithConfirmation: z.boolean().refine((val) => val === true, "Good faith confirmation is required"),
  accuracyStatement: z.boolean().refine((val) => val === true, "Accuracy statement under penalty of perjury is required"),
  signature: z.string().min(2, "Electronic signature is required").max(100),
  hp_trap: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json();
    const parsed = takedownSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid takedown request"),
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Bot honeypot check
    if (data.hp_trap && data.hp_trap.trim().length > 0) {
      return NextResponse.json(formatApiError("BOT_DETECTED", "Automated submission rejected."), {
        status: 400,
      });
    }

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "127.0.0.1";

    // Rate limiting: 5 takedown requests per hour per IP
    const limitResult = await rateLimit(`takedown:${ip}`, 5, 3600);
    if (!limitResult.success) {
      return NextResponse.json(
        formatApiError("RATE_LIMIT_EXCEEDED", "Too many requests submitted. Please contact takedown@watchpilot.example directly."),
        { status: 429 }
      );
    }

    // Verify infringing URL points to WatchPilot domain
    const cleanUrl = data.infringingUrl.trim();
    if (!cleanUrl.startsWith("/") && !cleanUrl.includes("watchpilot") && !cleanUrl.startsWith("http://localhost")) {
      return NextResponse.json(
        formatApiError("INVALID_TARGET", "The URL must refer to a page on WatchPilot."),
        { status: 400 }
      );
    }

    const ticketId = `WP-TD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    // Audit log this legal action
    await logAuditAction({
      actorId: "system",
      action: "TAKEDOWN_NOTICE_FILED",
      targetType: "TakedownNotice",
      targetId: ticketId,
      meta: {
        claimantName: sanitizeText(data.claimantName),
        claimantEmail: data.claimantEmail,
        workTitle: sanitizeText(data.workTitle),
        infringingUrl: cleanUrl,
        ip,
      },
    });

    return NextResponse.json(
      {
        success: true,
        ticketId,
        message: "Notice and takedown request recorded successfully. Our compliance desk will review and respond within 36 hours.",
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      formatApiError("SERVER_ERROR", err.message || "Failed to record notice."),
      { status: 500 }
    );
  }
}
