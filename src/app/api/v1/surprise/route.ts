import { NextRequest, NextResponse } from "next/server";
import { getSurpriseTitle } from "@/modules/media/service";
import { handleApiError } from "@/lib/validation";
import { MediaTypeSchema } from "@/adapters/metadata/interface";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const rawType = searchParams.get("type");
    const typeParsed = rawType ? MediaTypeSchema.safeParse(rawType) : null;

    const params = {
      type: typeParsed?.success ? typeParsed.data : undefined,
      genre: searchParams.get("genre") || undefined,
      mood: searchParams.get("mood") || undefined,
      language: searchParams.get("language") || undefined,
      region: searchParams.get("region") || undefined,
    };

    const title = await getSurpriseTitle(params);
    if (!title) {
      return NextResponse.json({ item: null, message: "No title matches the given filters" });
    }
    return NextResponse.json({ item: title });
  } catch (err) {
    return handleApiError(err);
  }
}
