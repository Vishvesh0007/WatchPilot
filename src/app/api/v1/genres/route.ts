import { NextResponse } from "next/server";
import { getTaxonomies } from "@/modules/media/service";
import { handleApiError } from "@/lib/validation";

export async function GET() {
  try {
    const { genres } = await getTaxonomies();
    return NextResponse.json({ genres });
  } catch (err) {
    return handleApiError(err);
  }
}
