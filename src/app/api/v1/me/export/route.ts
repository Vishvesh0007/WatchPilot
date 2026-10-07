import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { exportUserData } from "@/modules/user/service";
import { formatApiError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json(formatApiError("UNAUTHORIZED", "Sign in required to export your personal data."), { status: 401 });
  }

  const data = await exportUserData(user.id);
  const jsonString = JSON.stringify(data, null, 2);

  return new NextResponse(jsonString, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="watchpilot-user-export-${user.id}.json"`,
    },
  });
}
