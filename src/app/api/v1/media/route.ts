import { NextRequest, NextResponse } from "next/server";
import { getMediaList } from "@/modules/media/service";
import { handleApiError } from "@/lib/validation";
import { MediaTypeSchema } from "@/adapters/metadata/interface";
import { LanguageKind } from "@/modules/media/language-helpers";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const rawType = searchParams.get("type");
    const typeParsed = rawType ? MediaTypeSchema.safeParse(rawType) : null;

    const rawKind = searchParams.get("languageKind");
    const languageKind: LanguageKind | undefined =
      rawKind === "original" || rawKind === "audio" || rawKind === "subtitle"
        ? rawKind
        : undefined;
    const runtimeParam = searchParams.get("runtimeMax") || searchParams.get("runtime");

    const params = {
      type: typeParsed?.success ? typeParsed.data : undefined,
      genre: searchParams.get("genre") || undefined,
      mood: searchParams.get("mood") || undefined,
      language: searchParams.get("language") || undefined,
      languageKind,
      country: searchParams.get("country") || undefined,
      year: searchParams.get("year") ? parseInt(searchParams.get("year")!, 10) : undefined,
      runtimeMax: runtimeParam ? parseInt(runtimeParam, 10) : undefined,
      ratingMin: searchParams.get("rating") ? parseFloat(searchParams.get("rating")!) : undefined,
      provider: searchParams.get("provider") || undefined,
      region: searchParams.get("region") || undefined,
      sort: (searchParams.get("sort") as any) || "trending",
      page: searchParams.get("page") ? parseInt(searchParams.get("page")!, 10) : 1,
      limit: searchParams.get("limit") ? parseInt(searchParams.get("limit")!, 10) : 24,
    };

    const result = await getMediaList(params);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
