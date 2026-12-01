import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { deleteMemory } from "@/modules/user/service";
import { formatApiError } from "@/lib/validation";
import { invalidateUserRecommendationCache } from "@/lib/cache-invalidation";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to manage memories."), { status: 401 });
  }

  const success = await deleteMemory(user.id, id);
  if (!success) {
    return NextResponse.json(formatApiError("NOT_FOUND", "Memory item not found or not owned by user."), { status: 404 });
  }

  await invalidateUserRecommendationCache(user.id);
  return NextResponse.json({ success: true });
}
