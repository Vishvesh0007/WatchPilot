import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { deleteUserAccount } from "@/modules/user/service";
import { formatApiError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function DELETE(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to delete account."), { status: 401 });
  }

  const success = await deleteUserAccount(user.id);
  return NextResponse.json({
    success,
    message: "Your account and all associated personal records have been permanently deleted.",
  });
}
