import { NextRequest, NextResponse } from "next/server";
import { getSearchSuggestions } from "@/modules/media/service";
import { handleApiError } from "@/lib/validation";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") || "";
    const result = await getSearchSuggestions(q);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
