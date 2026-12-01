import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { getUserRatings, rateMedia, deleteRating, getUserRatingForMedia } from "@/modules/user/service";
import { formatApiError } from "@/lib/validation";
import { invalidateUserRecommendationCache } from "@/lib/cache-invalidation";
import { z } from "zod";

export const dynamic = "force-dynamic";

const ratingSchema = z.object({
  mediaId: z.string().min(1, "mediaId is required"),
  value: z
    .number({
      required_error: "Rating value is required",
      invalid_type_error: "Rating value must be a number",
    })
    .int("Rating value must be an integer")
    .min(1, "Rating must be between 1 and 5 stars")
    .max(5, "Rating must be between 1 and 5 stars"),
});

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to view your ratings."), { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const mediaId = searchParams.get("mediaId");

  if (mediaId) {
    const value = await getUserRatingForMedia(user.id, mediaId);
    return NextResponse.json({ mediaId, value });
  }

  const ratings = await getUserRatings(user.id);
  return NextResponse.json({ ratings });
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to submit a rating."), { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = ratingSchema.safeParse(body);

    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message || "Invalid rating";
      return NextResponse.json(formatApiError("VALIDATION_FAILED", firstError), { status: 400 });
    }

    const { mediaId, value } = parsed.data;
    const rating = await rateMedia(user.id, mediaId, value);
    await invalidateUserRecommendationCache(user.id);
    return NextResponse.json({ success: true, rating }, { status: 200 });
  } catch (err: any) {
    return NextResponse.json(formatApiError("VALIDATION_FAILED", err.message || "Failed to submit rating."), { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required."), { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const mediaId = searchParams.get("mediaId");
  if (!mediaId) {
    return NextResponse.json(formatApiError("VALIDATION_FAILED", "mediaId query param is required."), { status: 400 });
  }

  const success = await deleteRating(user.id, mediaId);
  if (success) await invalidateUserRecommendationCache(user.id);
  return NextResponse.json({ success });
}
