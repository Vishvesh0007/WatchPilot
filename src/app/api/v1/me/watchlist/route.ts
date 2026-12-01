import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { getWatchlist, addToWatchlist } from "@/modules/user/service";
import { formatApiError } from "@/lib/validation";
import { invalidateUserRecommendationCache } from "@/lib/cache-invalidation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to view your watchlist."), { status: 401 });
  }

  const items = await getWatchlist(user.id);
  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to add to watchlist."), { status: 401 });
  }

  try {
    const body = await request.json();
    const { mediaId } = body;
    if (!mediaId || typeof mediaId !== "string") {
      return NextResponse.json(formatApiError("VALIDATION_FAILED", "mediaId is required."), { status: 400 });
    }

    const item = await addToWatchlist(user.id, mediaId);
    await invalidateUserRecommendationCache(user.id);
    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(formatApiError("INTERNAL_ERROR", err.message || "Failed to add to watchlist."), { status: 500 });
  }
}
