import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { getUserReviews, createReview, deleteReview } from "@/modules/user/service";
import { formatApiError } from "@/lib/validation";
import { validateZeroUrlText, sanitizeText } from "@/lib/sanitizer";
import { rateLimit } from "@/lib/rate-limit";
import { z } from "zod";

export const dynamic = "force-dynamic";

const reviewSchema = z.object({
  mediaId: z.string().min(1, "mediaId is required"),
  body: z.string().min(5, "Review must be at least 5 characters").max(2000, "Review cannot exceed 2000 characters"),
  hp_trap: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to view your reviews."), { status: 401 });
  }

  const reviews = await getUserReviews(user.id);
  return NextResponse.json({ reviews });
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to write a review."), { status: 401 });
  }

  try {
    const rawBody = await request.json();
    const parsed = reviewSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid review"), {
        status: 400,
      });
    }

    const { mediaId, body, hp_trap } = parsed.data;

    // Bot honeypot protection
    if (hp_trap && hp_trap.trim().length > 0) {
      return NextResponse.json(formatApiError("BOT_DETECTED", "Automated submission rejected."), {
        status: 400,
      });
    }

    // Rate limit per user: 15 reviews per minute
    const limitResult = await rateLimit(`reviews:${user.id}`, 15, 60);
    if (!limitResult.success) {
      return NextResponse.json(
        formatApiError("RATE_LIMIT_EXCEEDED", "Review submission rate limit reached. Please wait a minute."),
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

    // Strict Zero-URL policy check
    const cleanBody = sanitizeText(body);
    const urlCheck = validateZeroUrlText(cleanBody, "Review");
    if (!urlCheck.isValid) {
      return NextResponse.json(formatApiError("PROHIBITED_CONTENT", urlCheck.error!), { status: 400 });
    }

    const review = await createReview(user.id, mediaId, cleanBody);
    return NextResponse.json({ success: true, review }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(formatApiError("VALIDATION_FAILED", err.message || "Failed to create review."), { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to delete reviews."), { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const reviewId = searchParams.get("id");
  if (!reviewId) {
    return NextResponse.json(formatApiError("VALIDATION_FAILED", "Review id is required."), { status: 400 });
  }

  const success = await deleteReview(user.id, reviewId);
  return NextResponse.json({ success });
}
