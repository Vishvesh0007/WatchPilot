import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { evaluateMoodPick } from "@/modules/discovery/mood-picks";
import { rankCandidates } from "@/modules/ai/ranker";
import { emptyIntent } from "@/modules/ai/intent-schema";
import { rulesBasedParse } from "@/modules/ai/rules-parser";
import { GeminiLLMAdapter } from "@/adapters/llm/gemini";
import { parseIntent } from "@/modules/ai/intent-parser";
import { llmAdapter } from "@/adapters/llm";
import { MediaListItem } from "@/modules/media/service";

const makeCandidate = (overrides: Partial<MediaListItem>): MediaListItem => ({
  id: "id-1",
  type: "MOVIE",
  title: "Sample Movie",
  originalTitle: null,
  synopsis: "A compelling story.",
  releaseDate: new Date("2004-06-15T00:00:00.000Z"),
  runtimeMinutes: 105,
  originCountry: "US",
  rating: 8.2,
  ratingCount: 500,
  popularity: 80,
  posterUrl: "/posters/sample.webp",
  backdropUrl: null,
  genres: ["Drama"],
  moods: ["Emotional"],
  languages: ["en"],
  availability: [],
  ...overrides,
});

const catalogFixtures: MediaListItem[] = [
  makeCandidate({
    id: "happy-1990",
    title: "Sunny Days 1990",
    releaseDate: new Date("1990-05-01T00:00:00.000Z"),
    runtimeMinutes: 88,
    genres: ["Comedy"],
    moods: ["Happy", "Feel-Good"],
    rating: 8.1,
  }),
  makeCandidate({
    id: "motivated-anime",
    type: "ANIME_MOVIE",
    title: "Rise Again",
    releaseDate: new Date("2018-09-10T00:00:00.000Z"),
    runtimeMinutes: 112,
    genres: ["Animation", "Drama"],
    moods: ["Motivational", "Inspirational", "Uplifting"],
    rating: 8.7,
  }),
  makeCandidate({
    id: "emotional-2004",
    title: "Autumn Letters",
    releaseDate: new Date("2004-11-20T00:00:00.000Z"),
    runtimeMinutes: 115,
    genres: ["Drama", "Romance"],
    moods: ["Emotional", "Sad"],
    rating: 8.5,
  }),
  makeCandidate({
    id: "funny-2007",
    title: "Weekend Chaos",
    releaseDate: new Date("2007-07-04T00:00:00.000Z"),
    runtimeMinutes: 85,
    genres: ["Comedy"],
    moods: ["Funny", "Lighthearted"],
    rating: 7.9,
  }),
  makeCandidate({
    id: "mind-bending-2010",
    title: "Mirrored Realities",
    releaseDate: new Date("2010-08-12T00:00:00.000Z"),
    runtimeMinutes: 148,
    genres: ["Sci-Fi", "Thriller"],
    moods: ["Mind-Bending", "Suspenseful"],
    rating: 8.9,
  }),
  makeCandidate({
    id: "missing-runtime-happy",
    title: "Unknown Runtime Joy",
    releaseDate: new Date("2021-01-01T00:00:00.000Z"),
    runtimeMinutes: null,
    genres: ["Comedy"],
    moods: ["Happy"],
    rating: 7.5,
  }),
];

describe("Decision Strip — Mood Picks", () => {
  it("matches assigned database moods strictly and scores accurately", () => {
    const res = evaluateMoodPick(catalogFixtures, "motivational", "any");
    expect(res.pick).not.toBeNull();
    expect(res.pick!.media.id).toBe("motivated-anime");
    expect(res.pick!.isExactRuntimeMatch).toBe(true);
  });

  it("enforces strict runtime compatibility and excludes missing runtime when max runtime is set", () => {
    const res = evaluateMoodPick(catalogFixtures, "happy", 90);
    expect(res.pick).not.toBeNull();
    expect(res.pick!.media.id).toBe("happy-1990");

    // No happy title <= 30m in catalogFixtures
    const under30 = evaluateMoodPick(catalogFixtures, "happy", 30);
    expect(under30.pick).toBeNull();
    expect(under30.totalExactMatches).toBe(0);
    expect(under30.closestAlternative).not.toBeNull();
    expect(under30.closestAlternative!.isExactRuntimeMatch).toBe(false);

    // Ensure missing-runtime-happy never sneaks into <= 120m
    const onlyNullRuntime = evaluateMoodPick(
      [catalogFixtures.find((c) => c.id === "missing-runtime-happy")!],
      "happy",
      120
    );
    expect(onlyNullRuntime.pick).toBeNull();
  });
});

describe("AI Rules-Based Parser & Ranker — Moods, Years, Decades, Runtime", () => {
  it("parses emotional states, 1990s/2000s decades, explicit years, and runtimes", () => {
    const unmotivated = rulesBasedParse("I feel unmotivated, help me pick something");
    expect(unmotivated.moods).toEqual(expect.arrayContaining(["motivational"]));

    const happy = rulesBasedParse("I feel happy today");
    expect(happy.moods).toContain("happy");

    const y1990 = rulesBasedParse("Find a movie released in 1990");
    expect(y1990.years).toEqual([1990]);

    const y2000s = rulesBasedParse("Recommend a funny movie from the 2000s under 2 hours");
    expect(y2000s.years).toContain(2000);
    expect(y2000s.years).toContain(2009);
    expect(y2000s.max_runtime_minutes).toBe(120);
    expect(y2000s.moods).toContain("funny");
  });

  it("rankCandidates enforces hard year filtering and strict runtime bounds", () => {
    const intent1990 = {
      ...emptyIntent(),
      years: [1990],
    };
    const res1990 = rankCandidates(catalogFixtures, intent1990);
    expect(res1990.map((r) => r.media.id)).toEqual(["happy-1990"]);

    const intent2000sFunny = {
      ...emptyIntent(),
      moods: ["funny"],
      years: [2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009],
      max_runtime_minutes: 120,
    };
    const res2000s = rankCandidates(catalogFixtures, intent2000sFunny);
    expect(res2000s[0].media.id).toBe("funny-2007");
    expect(res2000s.map((r) => r.media.id)).not.toContain("happy-1990");
    expect(res2000s.map((r) => r.media.id)).not.toContain("mind-bending-2010");
  });
});

describe("Gemini LLM Adapter & Intent Parser", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("injects DB mood & genre lists into Gemini request and parses valid JSON response", async () => {
    let capturedBody: Record<string, unknown> | null = null;

    globalThis.fetch = vi.fn().mockImplementation(async (_url, init) => {
      capturedBody = JSON.parse(String(init?.body ?? "{}"));
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      content_types: [],
                      genres: ["drama"],
                      moods: ["motivational", "inspirational"],
                      similar_to: [],
                      max_runtime_minutes: 120,
                      min_runtime_minutes: null,
                      languages: [],
                      years: [],
                      avoid: [],
                      tone: "uplifting",
                      confidence: 0.92,
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    const adapter = new GeminiLLMAdapter("test-gemini-key", "gemini-2.5-flash", 5000);
    expect(adapter.provider).toBe("gemini");

    const parsed = await adapter.parseIntent("I feel unmotivated", {
      availableMoods: [
        { slug: "motivational", name: "Motivational" },
        { slug: "inspirational", name: "Inspirational" },
      ],
      availableGenres: [{ slug: "drama", name: "Drama" }],
    });

    expect(parsed).toMatchObject({
      moods: ["motivational", "inspirational"],
      max_runtime_minutes: 120,
    });
    const promptSent = JSON.stringify(capturedBody);
    expect(promptSent).toContain("motivational (Motivational)");
    expect(promptSent).toContain("drama (Drama)");
  });

  it("sets usedAI=true when Gemini provider succeeds via parseIntent", async () => {
    vi.spyOn(llmAdapter, "parseIntent").mockResolvedValueOnce({
      content_types: [],
      genres: [],
      moods: ["happy"],
      similar_to: [],
      max_runtime_minutes: null,
      min_runtime_minutes: null,
      languages: [],
      years: [],
      avoid: [],
      tone: "cheerful",
      confidence: 0.9,
    });
    // Temporarily emulate gemini provider on singleton
    const originalProvider = Object.getOwnPropertyDescriptor(llmAdapter, "provider");
    Object.defineProperty(llmAdapter, "provider", {
      value: "gemini",
      configurable: true,
    });

    const result = await parseIntent("I feel happy today");
    expect(result.usedAI).toBe(true);
    expect(result.intent.moods).toEqual(["happy"]);

    if (originalProvider) {
      Object.defineProperty(llmAdapter, "provider", originalProvider);
    } else {
      delete (llmAdapter as { provider?: string }).provider;
    }
  });
});

describe("Admin Media & Recommendations Integration Contracts", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects unauthorized POST /api/v1/admin/media before touching database", async () => {
    vi.doMock("@/lib/auth", () => ({
      requireAdmin: vi.fn().mockResolvedValue(null),
      logAudit: vi.fn(),
    }));

    const { POST } = await import("@/app/api/v1/admin/media/route");
    const req = new NextRequest("http://localhost:3000/api/v1/admin/media", {
      method: "POST",
      body: JSON.stringify({ title: "Unauthorized Test" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(403);
  });

  it("POST /api/v1/recommendations/query only returns published DB items matching intent (never invented)", async () => {
    vi.doMock("@/lib/db", () => ({
      db: {
        siteSetting: {
          findUnique: vi.fn().mockResolvedValue({ key: "ai_finder_enabled", value: true }),
        },
        memoryItem: { findMany: vi.fn().mockResolvedValue([]) },
        media: {
          findMany: vi.fn().mockResolvedValue([{ id: "happy-1990" }]),
        },
        mediaAvailability: { findFirst: vi.fn().mockResolvedValue(null) },
        recommendationEvent: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
      },
    }));
    vi.doMock("@/lib/user-auth", () => ({
      getUserId: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock("@/modules/ai/cost-caps", () => ({
      checkRateLimit: vi.fn().mockResolvedValue({
        allowed: true,
        remaining: 10,
        resetAt: new Date(Date.now() + 60_000),
      }),
      checkTokenCap: vi.fn(),
      getClientIdentifier: vi.fn().mockResolvedValue("test-session"),
    }));
    vi.doMock("@/modules/media/service", () => ({
      getTaxonomies: vi.fn().mockResolvedValue({
        genres: [{ slug: "comedy", name: "Comedy", count: 2 }],
        moods: [
          { slug: "happy", name: "Happy", count: 2 },
          { slug: "emotional", name: "Emotional", count: 1 },
        ],
        languages: [{ code: "en", count: 2 }],
      }),
      getMediaList: vi.fn().mockResolvedValue({
        items: catalogFixtures,
        pagination: { page: 1, limit: 50, total: catalogFixtures.length, totalPages: 1 },
      }),
    }));

    const { POST } = await import("@/app/api/v1/recommendations/query/route");
    const req = new NextRequest("http://localhost:3000/api/v1/recommendations/query", {
      method: "POST",
      body: JSON.stringify({ query: "Find a happy movie released in 1990" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.items.length).toBe(1);
    expect(data.items[0].media.id).toBe("happy-1990");
    expect(data.intent.years).toEqual([1990]);
  });
});
