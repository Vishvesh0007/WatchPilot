import { NextRequest, NextResponse } from "next/server";
import { getMediaReviews } from "@/modules/user/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const reviews = await getMediaReviews(id);
  return NextResponse.json({ reviews });
}
