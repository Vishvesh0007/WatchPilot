import { NextResponse } from "next/server";
import { getTaxonomies } from "@/modules/media/service";
import { handleApiError } from "@/lib/validation";

export async function GET() {
  try {
    const { languages } = await getTaxonomies();
    return NextResponse.json({ languages });
  } catch (err) {
    return handleApiError(err);
  }
}
