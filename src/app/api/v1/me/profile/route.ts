import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { getUserProfile, updateUserProfile } from "@/modules/user/service";
import { formatApiError } from "@/lib/validation";
import { z } from "zod";

export const dynamic = "force-dynamic";

const profilePatchSchema = z.object({
  displayName: z.string().min(1).max(50).optional(),
  region: z.string().length(2).optional(),
  preferences: z.record(z.any()).optional(),
});

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to view your profile."), { status: 401 });
  }

  const profile = await getUserProfile(user.id);
  if (!profile) {
    return NextResponse.json(formatApiError("NOT_FOUND", "User profile not found."), { status: 404 });
  }

  return NextResponse.json({ profile });
}

export async function PATCH(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to update your profile."), { status: 401 });
  }

  try {
    const rawBody = await request.json();
    const parsed = profilePatchSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid profile data"), {
        status: 400,
      });
    }

    const updated = await updateUserProfile(user.id, parsed.data);
    return NextResponse.json({ success: true, profile: updated });
  } catch (err: any) {
    return NextResponse.json(formatApiError("INTERNAL_ERROR", err.message || "Failed to update profile."), { status: 500 });
  }
}
