import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { getUserMemories, clearUserMemories } from "@/modules/user/service";
import { formatApiError } from "@/lib/validation";
import { invalidateUserRecommendationCache } from "@/lib/cache-invalidation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to view your memories."), { status: 401 });
  }

  const memories = await getUserMemories(user.id);
  return NextResponse.json({ memories });
}

export async function DELETE(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to manage memories."), { status: 401 });
  }

  const deletedCount = await clearUserMemories(user.id);
  await invalidateUserRecommendationCache(user.id);
  return NextResponse.json({ success: true, deletedCount });
}
