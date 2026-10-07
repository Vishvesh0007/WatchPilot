import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { trackSearchEvent } from "@/modules/user/service";
import { z } from "zod";

export const dynamic = "force-dynamic";

const searchEventSchema = z.object({
  sessionId: z.string().min(1),
  query: z.string(),
  filters: z.any().optional(),
  resultCount: z.number().int().nonnegative(),
  consentGranted: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json();
    const parsed = searchEventSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid event data" }, { status: 400 });
    }

    const consentCookie = request.cookies.get("wp_consent")?.value;
    const consentAllowed = parsed.data.consentGranted ?? (consentCookie === "all");

    if (!consentAllowed) {
      return NextResponse.json({ recorded: false, reason: "Consent withheld" }, { status: 200 });
    }

    const user = await getAuthenticatedUser(request);

    await trackSearchEvent({
      userId: user?.id,
      sessionId: parsed.data.sessionId,
      query: parsed.data.query,
      filters: parsed.data.filters,
      resultCount: parsed.data.resultCount,
    });

    return NextResponse.json({ recorded: true }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to record event" }, { status: 500 });
  }
}
