import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { submitTitleSuggestion } from "@/modules/user/service";
import { formatApiError } from "@/lib/validation";
import { validateZeroUrlText, sanitizeText } from "@/lib/sanitizer";
import { rateLimit } from "@/lib/rate-limit";
import { z } from "zod";

export const dynamic = "force-dynamic";

const suggestionSchema = z.object({
  title: z.string().min(2, "Title must be at least 2 characters").max(200, "Title is too long"),
  year: z.number().int().min(1888).max(2100).optional(),
  type: z.enum(["MOVIE", "ANIME_MOVIE", "TV_SERIES", "ANIME_SERIES", "TV_SHOW", "SPECIAL"]).optional(),
  reason: z.string().max(1000).optional(),
  submitterEmail: z.string().email().optional(),
  hp_trap: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json();
    const parsed = suggestionSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid submission"), {
        status: 400,
      });
    }

    const { title, year, type, reason, submitterEmail, hp_trap } = parsed.data;

    // Bot honeypot protection: if hidden field is filled, silently reject or error
    if (hp_trap && hp_trap.trim().length > 0) {
      return NextResponse.json(formatApiError("BOT_DETECTED", "Automated submission rejected."), {
        status: 400,
      });
    }

    // IP address extraction
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "127.0.0.1";

    // Rate limiting: 5 requests per minute per IP
    const limitResult = await rateLimit(`suggest:${ip}`, 5, 60);
    if (!limitResult.success) {
      return NextResponse.json(
        formatApiError("RATE_LIMIT_EXCEEDED", "Too many suggestions submitted. Please wait a moment before trying again."),
        {
          status: 429,
          headers: {
            "X-RateLimit-Limit": String(limitResult.limit),
            "X-RateLimit-Remaining": String(limitResult.remaining),
            "X-RateLimit-Reset": String(limitResult.reset),
          },
        }
      );
    }

    // Zero-URL enforcement
    const titleCheck = validateZeroUrlText(title, "Title");
    if (!titleCheck.isValid) {
      return NextResponse.json(formatApiError("PROHIBITED_CONTENT", titleCheck.error!), { status: 400 });
    }

    if (reason) {
      const reasonCheck = validateZeroUrlText(reason, "Reason");
      if (!reasonCheck.isValid) {
        return NextResponse.json(formatApiError("PROHIBITED_CONTENT", reasonCheck.error!), { status: 400 });
      }
    }

    const user = await getAuthenticatedUser(request);
    const email = submitterEmail || user?.email;

    const result = await submitTitleSuggestion({
      title: sanitizeText(title),
      year,
      type,
      reason: reason ? sanitizeText(reason) : undefined,
      submitterEmail: email,
      ip,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: any) {
    const isRateLimit = err.message && err.message.toLowerCase().includes("rate limit");
    return NextResponse.json(
      formatApiError(isRateLimit ? "RATE_LIMIT_EXCEEDED" : "VALIDATION_FAILED", err.message || "Failed to submit suggestion."),
      { status: isRateLimit ? 429 : 400 }
    );
  }
}
