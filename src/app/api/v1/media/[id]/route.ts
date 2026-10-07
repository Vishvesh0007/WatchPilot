import { NextRequest, NextResponse } from "next/server";
import { getMediaDetail } from "@/modules/media/service";
import { formatApiError } from "@/lib/validation";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json(
        formatApiError("VALIDATION_FAILED", "Title ID is required"),
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const region = searchParams.get("region") || "IN";

    const detail = await getMediaDetail(id, region);

    if (!detail) {
      return NextResponse.json(
        formatApiError("NOT_FOUND", `Title with ID '${id}' was not found.`),
        { status: 404 }
      );
    }

    return NextResponse.json({
      media: detail,
    });
  } catch (error) {
    return NextResponse.json(
      formatApiError("INTERNAL_ERROR", "Failed to retrieve title details", [
        error instanceof Error ? error.message : "Unknown error",
      ]),
      { status: 500 }
    );
  }
}
