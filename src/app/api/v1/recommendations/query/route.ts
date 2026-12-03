import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db as prisma } from "@/lib/db";
import { getUserId } from "@/lib/user-auth";

import { parseIntent } from "@/modules/ai/intent-parser";
import { rankCandidates, RankedResult } from "@/modules/ai/ranker";
import { generateExplanation } from "@/modules/ai/explainer";
import { applyMemory, MemoryFact } from "@/modules/ai/memory-integrator";
import { checkRateLimit, checkTokenCap, getClientIdentifier } from "@/modules/ai/cost-caps";
import { getMediaList, getTaxonomies, MediaListItem } from "@/modules/media/service";
import { normalizeTaxonomyToken } from "@/modules/discovery/mood-picks";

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

  // 5. Load user memory & live taxonomies from PostgreSQL
  const [rawMemories, taxonomies] = await Promise.all([
    userId
      ? prisma.memoryItem.findMany({
          where: {
            userId,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
        })
      : Promise.resolve([]),
    getTaxonomies().catch(() => ({ genres: [], moods: [], languages: [] })),
  ]);

  const memories: MemoryFact[] = rawMemories.map((m: any) => ({
    key: m.key,
    value: m.value,
    source: m.source as MemoryFact["source"],
    confidence: m.confidence ?? 0.5,
    expiresAt: m.expiresAt,
    createdAt: m.createdAt,
  }));

  const parseCtx = {
    session: session ?? undefined,
    region,
    availableMoods: taxonomies.moods.map((m) => ({ slug: m.slug, name: m.name })),
    availableGenres: taxonomies.genres.map((g) => ({ slug: g.slug, name: g.name })),
  };

  // 6. Parse intent (AI or rules-based depending on aiEnabled + adapter)
  let intentResult: Awaited<ReturnType<typeof parseIntent>>;
  if (aiEnabled) {
    intentResult = await parseIntent(query, parseCtx);
  } else {
    // AI disabled: always use rules-based fallback
    const { rulesBasedParse } = await import("@/modules/ai/rules-parser");
    intentResult = {
      intent: rulesBasedParse(query, parseCtx),
      usedAI: false,
      latencyMs: 0,
    };
  }

  const { intent, usedAI, latencyMs, tokensUsed } = intentResult;

  // Token cap logging
  if (tokensUsed) checkTokenCap(tokensUsed, query);

  // 7. Apply memory to intent (fills gaps only; does not override explicit constraints)
  const augmentedIntent = applyMemory(intent, memories);

  // Normalize mood/genre tokens against real DB taxonomy slugs
  const mapToCatalogSlugs = (
    values: string[],
    catalogList: { slug: string; name: string }[]
  ) => {
    const out = new Set<string>();
    for (const val of values) {
      const norm = normalizeTaxonomyToken(val);
      const exact = catalogList.find(
        (c) => normalizeTaxonomyToken(c.slug) === norm || normalizeTaxonomyToken(c.name) === norm
      );
      out.add(exact ? exact.slug : val);
    }
    return Array.from(out);
  };

  augmentedIntent.moods = mapToCatalogSlugs(augmentedIntent.moods, taxonomies.moods);
  augmentedIntent.genres = mapToCatalogSlugs(augmentedIntent.genres, taxonomies.genres);

  // Only constrain content_types if the query explicitly asked for movies/anime/series
  const explicitContentTypeMentioned = /\b(movie|movies|film|films|anime|series|tv\s*show|tv\s*series|show|shows)\b/i.test(
    query
  );
  const rankingIntent =
    !explicitContentTypeMentioned &&
    augmentedIntent.content_types.length === 1 &&
    augmentedIntent.content_types[0] === "movie"
      ? { ...augmentedIntent, content_types: [] }
      : augmentedIntent;

  // 8. Clarifying question — only when low confidence AND very short query AND no clear year/mood/genre
  let clarifyingQuestion: string | undefined;
  const hasExplicitSignals =
    rankingIntent.moods.length > 0 ||
    rankingIntent.genres.length > 0 ||
    rankingIntent.years.length > 0 ||
    Boolean(rankingIntent.max_runtime_minutes);

  if (rankingIntent.confidence < 0.5 && query.trim().length < 20 && !hasExplicitSignals) {
    clarifyingQuestion =
      "Could you tell me more — are you in the mood for a movie, anime, or a series, and what vibe or release era do you prefer?";
  }

  // 9. Retrieve candidates from PostgreSQL across year, mood, genre, and runtime
  const runtimeMax = rankingIntent.max_runtime_minutes ?? undefined;
  const poolQueries: Promise<{ items: MediaListItem[] }>[] = [];

  if (rankingIntent.years.length === 1) {
    poolQueries.push(getMediaList({ year: rankingIntent.years[0], runtimeMax, limit: 100 }));
  }
  for (const moodSlug of rankingIntent.moods.slice(0, 2)) {
    poolQueries.push(getMediaList({ mood: moodSlug, runtimeMax, limit: 50 }));
  }
  for (const genreSlug of rankingIntent.genres.slice(0, 2)) {
    poolQueries.push(getMediaList({ genre: genreSlug, runtimeMax, limit: 50 }));
  }
  if (
    poolQueries.length === 0 ||
    rankingIntent.years.length > 1 ||
    rankingIntent.similar_to.length > 0
  ) {
    poolQueries.push(getMediaList({ runtimeMax, limit: 100 }));
  }

  const poolResponses = await Promise.all(poolQueries);
  const mergedMap = new Map<string, MediaListItem>();
  for (const resp of poolResponses) {
    for (const item of resp.items) {
      if (!mergedMap.has(item.id)) {
        mergedMap.set(item.id, item);
      }
    }
  }
  const candidatePool = Array.from(mergedMap.values());

  // 10. Rank candidates (hard filters: content_types, avoid, years, strict runtime + scoring)
  let ranked: RankedResult[] = rankCandidates(candidatePool, rankingIntent, limit);

  // If explicit mood/genre filters were requested, prevent returning totally unrelated items
  if (rankingIntent.moods.length > 0 || rankingIntent.genres.length > 0) {
    const matchedRanked = ranked.filter((r) => {
      const hasMoodFeature = r.topFeatures.includes("mood match");
      const hasGenreFeature = r.topFeatures.includes("genre match");
      if (rankingIntent.moods.length > 0 && rankingIntent.genres.length > 0) {
        return hasMoodFeature || hasGenreFeature;
      }
      if (rankingIntent.moods.length > 0) return hasMoodFeature;
      return hasGenreFeature;
    });
    ranked = matchedRanked;
  }

  // 11. Strict DB safety net: verify every returned ID exists as a non-hidden Media row in PostgreSQL
  let verified: RankedResult[] = [];
  if (ranked.length > 0) {
    const publishedRows = await prisma.media.findMany({
      where: {
        id: { in: ranked.map((r) => r.media.id) },
        hidden: false,
      },
      select: { id: true },
    });
    const verifiedIds = new Set(publishedRows.map((row) => row.id));
    verified = ranked.filter((r) => verifiedIds.has(r.media.id));
  }

  // 12. Generate explanations
  const items = verified.map(({ media, fitScore, topFeatures }) => ({
    media,
    fit_score: fitScore,
    reason: generateExplanation(media, rankingIntent, topFeatures),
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
        : items.length > 0
          ? `Found ${items.length} title${items.length !== 1 ? "s" : ""} matching your request.`
          : "No matching titles were found in our catalog for your exact criteria.",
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
