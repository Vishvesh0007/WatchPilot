import { NextResponse } from "next/server";
import { getTaxonomies } from "@/modules/media/service";
import { handleApiError } from "@/lib/validation";

export async function GET() {
  try {
    const { moods } = await getTaxonomies();
    return NextResponse.json({ moods });
  } catch (err) {
    return handleApiError(err);
  }
}
