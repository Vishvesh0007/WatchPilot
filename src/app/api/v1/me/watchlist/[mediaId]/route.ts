import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { removeFromWatchlist, isInWatchlist } from "@/modules/user/service";
import { formatApiError } from "@/lib/validation";
import { invalidateUserRecommendationCache } from "@/lib/cache-invalidation";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ mediaId: string }> }
) {
  const { mediaId } = await context.params;
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ inWatchlist: false });
  }

  const inWatchlist = await isInWatchlist(user.id, mediaId);
  return NextResponse.json({ inWatchlist });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ mediaId: string }> }
) {
  const { mediaId } = await context.params;
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to manage watchlist."), { status: 401 });
  }

  const removed = await removeFromWatchlist(user.id, mediaId);
  if (removed) await invalidateUserRecommendationCache(user.id);
  return NextResponse.json({ success: removed });
}
