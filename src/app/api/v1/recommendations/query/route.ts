import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db as prisma } from "@/lib/db";
import { getUserId } from "@/lib/user-auth";

import { parseIntent } from "@/modules/ai/intent-parser";
import { rankCandidates } from "@/modules/ai/ranker";
import { generateExplanation } from "@/modules/ai/explainer";
import { applyMemory, MemoryFact } from "@/modules/ai/memory-integrator";
import { checkRateLimit, checkTokenCap, getClientIdentifier } from "@/modules/ai/cost-caps";
import { getMediaList } from "@/modules/media/service";

// ---------------------------------------------------------------------------
// Request schema
// ---------------------------------------------------------------------------

const QueryBodySchema = z.object({
  query: z.string().min(1).max(500),
  limit: z.number().int().min(1).max(20).optional().default(10),
  session: z
    .object({
      mood: z.string().nullable().optional(),
      time_available_minutes: z.number().nullable().optional(),
    })
    .optional(),
  region: z.string().max(4).optional(),
});

// Availability freshness threshold: 24 hours
const AVAILABILITY_FRESHNESS_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------

export async function POST(req: NextRequest) {
  // 1. Parse + validate request body
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Request body must be JSON" } },
      { status: 400 }
    );
  }

  const parsed = QueryBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_FAILED",
          message: "Invalid request",
          details: parsed.error.flatten().fieldErrors,
        },
      },
      { status: 400 }
    );
  }

  const { query, limit, session, region } = parsed.data;

  // 2. Feature flag check
  const aiSetting = await prisma.siteSetting.findUnique({
    where: { key: "ai_finder_enabled" },
  });
  const aiEnabled = aiSetting?.value !== false && aiSetting?.value !== "false";

  // 3. Auth (optional) + session ID
  const userId = await getUserId(req).catch(() => null);
  const sessionId =
    req.headers.get("x-session-id") ??
    (await getClientIdentifier());

  // 4. Rate limit (always check, even when AI is disabled, using ai_query events)
  const { allowed, remaining, resetAt } = await checkRateLimit(userId, sessionId);
  if (!allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Too many AI queries. Please try again later.",
        },
      },
      {
        status: 429,
        headers: {
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": resetAt.toISOString(),
        },
      }
    );
  }

  // 5. Load user memory (authenticated users only)
  let memories: MemoryFact[] = [];
  if (userId) {
    const rawMemories = await prisma.memoryItem.findMany({
      where: {
        userId,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    });
    memories = rawMemories.map((m: any) => ({
      key: m.key,
      value: m.value,
      source: m.source as MemoryFact["source"],
      confidence: m.confidence ?? 0.5,
      expiresAt: m.expiresAt,
      createdAt: m.createdAt,
    }));

  }

  // 6. Parse intent (AI or rules-based depending on aiEnabled + adapter)
  let intentResult: Awaited<ReturnType<typeof parseIntent>>;
  if (aiEnabled) {
    intentResult = await parseIntent(query, { session: session ?? undefined, region });
  } else {
    // AI disabled: always use rules-based fallback
    const { rulesBasedParse } = await import("@/modules/ai/rules-parser");
    intentResult = {
      intent: rulesBasedParse(query, { session: session ?? undefined, region }),
      usedAI: false,
      latencyMs: 0,
    };
  }

  const { intent, usedAI, latencyMs, tokensUsed } = intentResult;

  // Token cap logging
  if (tokensUsed) checkTokenCap(tokensUsed, query);

  // 7. Apply memory to intent (fills gaps only; does not override explicit constraints)
  const augmentedIntent = applyMemory(intent, memories);

  // 8. Clarifying question — only when low confidence AND very short query
  let clarifyingQuestion: string | undefined;
  if (augmentedIntent.confidence < 0.5 && query.trim().length < 20) {
    clarifyingQuestion =
      "Could you tell me more — are you in the mood for a movie or a series, and do you have a preferred genre?";
  }

  // 9. Retrieve candidates from DB (pool of 50)
  // getMediaList accepts a single genre/mood filter; use the top signals
  // The ranker then applies multi-genre/mood scoring across the full pool
  const candidateResult = await getMediaList({
    genre: augmentedIntent.genres[0],
    mood: augmentedIntent.moods[0],
    limit: 50,
  });
  let candidatePool = candidateResult.items;
  if (candidatePool.length === 0 && (augmentedIntent.genres[0] || augmentedIntent.moods[0])) {
    const fallbackResult = await getMediaList({ limit: 50 });
    candidatePool = fallbackResult.items;
  }

  // 10. Rank candidates (hard filters + scoring)
  const ranked = rankCandidates(candidatePool, augmentedIntent, limit);

  // 11. Safety net: drop any media_id not in the DB (shouldn't happen, but guard anyway)
  const verifiedIds = new Set(candidatePool.map((m) => m.id));
  const verified = ranked.filter((r) => verifiedIds.has(r.media.id));

  // 12. Generate explanations
  const items = verified.map(({ media, fitScore, topFeatures }) => ({
    media,
    fit_score: fitScore,
    reason: generateExplanation(media, augmentedIntent, topFeatures),
  }));

  // 13. Availability freshness warning: flag items with no fresh availability
  const itemsWithAvailability = await Promise.all(
    items.map(async (item) => {
      const freshAvailability = await prisma.mediaAvailability.findFirst({
        where: {
          mediaId: item.media.id,
          lastCheckedAt: {
            gte: new Date(Date.now() - AVAILABILITY_FRESHNESS_MS),
          },
          ...(region ? { region } : {}),
        },
        include: { provider: true },
      });
      return {
        ...item,
        available_on: freshAvailability
          ? {
              provider: freshAvailability.provider.name,
              type: freshAvailability.type,
              region: freshAvailability.region,
            }
          : null,
      };
    })
  );

  // 14. Record ai_query event for rate limiting + analytics
  try {
    await prisma.recommendationEvent.createMany({
      data: verified.slice(0, 5).map((r) => ({
        userId: userId ?? undefined,
        sessionId,
        mediaId: r.media.id,
        action: "ai_query",
        intent: JSON.parse(JSON.stringify(augmentedIntent)),
        fitScore: r.fitScore,
      })),

      skipDuplicates: true,
    });
  } catch {
    // Non-fatal: analytics/rate-limit write failure should not block recommendations
  }

  // 15. Return response
  return NextResponse.json(
    {
      intent: augmentedIntent,
      items: itemsWithAvailability,
      explanation: clarifyingQuestion
        ? null
        : `Found ${items.length} title${items.length !== 1 ? "s" : ""} matching your request.`,
      clarifying_question: clarifyingQuestion ?? null,
      meta: {
        used_ai: usedAI,
        latency_ms: latencyMs,
        ai_enabled: aiEnabled,
      },
    },
    {
      headers: {
        "X-RateLimit-Remaining": String(remaining - 1),
        "X-RateLimit-Reset": resetAt.toISOString(),
      },
    }
  );
}
