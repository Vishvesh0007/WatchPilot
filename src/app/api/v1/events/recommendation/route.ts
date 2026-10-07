import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { trackRecommendationEvent } from "@/modules/user/service";
import { z } from "zod";

export const dynamic = "force-dynamic";

const recEventSchema = z.object({
  sessionId: z.string().min(1),
  mediaId: z.string().min(1),
  action: z.string().min(1),
  intent: z.any().optional(),
  fitScore: z.number().optional(),
  consentGranted: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json();
    const parsed = recEventSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid recommendation event data" }, { status: 400 });
    }

    const consentCookie = request.cookies.get("wp_consent")?.value;
    const consentAllowed = parsed.data.consentGranted ?? (consentCookie === "all");

    if (!consentAllowed) {
      return NextResponse.json({ recorded: false, reason: "Consent withheld" }, { status: 200 });
    }

    const user = await getAuthenticatedUser(request);

    await trackRecommendationEvent({
      userId: user?.id,
      sessionId: parsed.data.sessionId,
      mediaId: parsed.data.mediaId,
      action: parsed.data.action,
      intent: parsed.data.intent,
      fitScore: parsed.data.fitScore,
    });

    return NextResponse.json({ recorded: true }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to record event" }, { status: 500 });
  }
}
