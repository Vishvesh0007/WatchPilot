import { NextRequest, NextResponse } from "next/server";
import { searchMedia } from "@/modules/media/service";
import { handleApiError } from "@/lib/validation";
import { MediaTypeSchema } from "@/adapters/metadata/interface";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") || "";

    const rawType = searchParams.get("type");
    const typeParsed = rawType ? MediaTypeSchema.safeParse(rawType) : null;

    const params = {
      type: typeParsed?.success ? typeParsed.data : undefined,
      genre: searchParams.get("genre") || undefined,
      language: searchParams.get("language") || undefined,
      region: searchParams.get("region") || undefined,
      limit: searchParams.get("limit") ? parseInt(searchParams.get("limit")!, 10) : 24,
    };

    const result = await searchMedia(q, params);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
