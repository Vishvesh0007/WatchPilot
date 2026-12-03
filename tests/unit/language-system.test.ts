import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { rulesBasedParse } from "@/modules/ai/rules-parser";
import { rankCandidates } from "@/modules/ai/ranker";
import { emptyIntent } from "@/modules/ai/intent-schema";
import { GeminiLLMAdapter } from "@/adapters/llm/gemini";
import { MediaListItem } from "@/modules/media/service";

const makeMedia = (overrides: Partial<MediaListItem>): MediaListItem => ({
  id: "m-base",
  type: "MOVIE",
  title: "Base Title",
  originalTitle: null,
  synopsis: "Synopsis",
  releaseDate: new Date("2020-01-01T00:00:00.000Z"),
  runtimeMinutes: 100,
  originCountry: "IN",
  rating: 8.1,
  ratingCount: 200,
  popularity: 80,
  posterUrl: "/posters/base.webp",
  backdropUrl: null,
  genres: ["Drama"],
  moods: ["Happy"],
  languages: ["hi"],
  languageDetails: [{ code: "hi", slug: "hindi", name: "Hindi", kind: "original" }],
  availability: [],
  ...overrides,
});

const sampleCatalog: MediaListItem[] = [
  makeMedia({
    id: "hindi-happy-short",
    type: "MOVIE",
    title: "Dil Ki Khushi",
    releaseDate: new Date("2022-05-10T00:00:00.000Z"),
    runtimeMinutes: 105,
    genres: ["Comedy", "Drama"],
    moods: ["Happy", "Feel-Good"],
    languages: ["hi"],
    languageDetails: [
      { code: "hi", slug: "hindi", name: "Hindi", kind: "original" },
      { code: "en", slug: "english", name: "English", kind: "subtitle" },
    ],
  }),
  makeMedia({
    id: "anime-ja-only",
    type: "ANIME_SERIES",
    title: "Tokyo Horizon",
    releaseDate: new Date("2019-04-01T00:00:00.000Z"),
    runtimeMinutes: 24,
    originCountry: "JP",
    genres: ["Action", "Animation"],
    moods: ["Motivational", "Inspirational"],
    languages: ["ja", "hi"],
    languageDetails: [
      { code: "ja", slug: "japanese", name: "Japanese", kind: "original" },
      // Hindi is ONLY subtitle here, NOT audio dub!
      { code: "hi", slug: "hindi", name: "Hindi", kind: "subtitle" },
    ],
  }),
  makeMedia({
    id: "anime-hindi-dubbed",
    type: "ANIME_MOVIE",
    title: "Solar Blade",
    releaseDate: new Date("2021-07-15T00:00:00.000Z"),
    runtimeMinutes: 98,
    originCountry: "JP",
    genres: ["Action", "Animation"],
    moods: ["Motivational", "Thrilling"],
    languages: ["ja", "hi"],
    languageDetails: [
      { code: "ja", slug: "japanese", name: "Japanese", kind: "original" },
      { code: "hi", slug: "hindi", name: "Hindi", kind: "audio" },
    ],
  }),
  makeMedia({
    id: "korean-thriller",
    type: "MOVIE",
    title: "Seoul Midnight",
    releaseDate: new Date("2020-10-02T00:00:00.000Z"),
    runtimeMinutes: 118,
    originCountry: "KR",
    genres: ["Thriller"],
    moods: ["Tense"],
    languages: ["ko"],
    languageDetails: [{ code: "ko", slug: "korean", name: "Korean", kind: "original" }],
  }),
  makeMedia({
    id: "english-comedy",
    type: "MOVIE",
    title: "London Brunch",
    releaseDate: new Date("2018-03-11T00:00:00.000Z"),
    runtimeMinutes: 94,
    originCountry: "GB",
    genres: ["Comedy"],
    moods: ["Funny", "Happy"],
    languages: ["en"],
    languageDetails: [{ code: "en", slug: "english", name: "English", kind: "original" }],
  }),
];

describe("Admin Taxonomy — Language CRUD & RBAC", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("enforces RBAC on /api/v1/admin/taxonomy", async () => {
    vi.doMock("@/lib/admin-auth", () => ({
      requireAdminRole: vi.fn().mockResolvedValue({
        errorResponse: new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 }),
      }),
    }));

    const { POST } = await import("@/app/api/v1/admin/taxonomy/route");
    const req = new NextRequest("http://localhost/api/v1/admin/taxonomy", {
      method: "POST",
      body: JSON.stringify({ type: "language", name: "Tamil", slug: "tamil" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
  });

  it("creates, edits, prevents duplicates, and confirms deletion of assigned languages", async () => {
    const mockDb = {
      genre: { findMany: vi.fn().mockResolvedValue([]) },
      mood: { findMany: vi.fn().mockResolvedValue([]) },
      language: {
        findMany: vi.fn().mockResolvedValue([
          { id: "l-hi", name: "Hindi", slug: "hindi", code: "hi", _count: { media: 2 } },
        ]),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      mediaLanguage: {
        deleteMany: vi.fn().mockResolvedValue({ count: 2 }),
      },
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(mockDb)),
    };

    vi.doMock("@/lib/db", () => ({ db: mockDb }));
    vi.doMock("@/lib/admin-auth", () => ({
      requireAdminRole: vi.fn().mockResolvedValue({ user: { id: "admin-1", role: "ADMIN" } }),
    }));
    vi.doMock("@/lib/audit", () => ({ logAuditAction: vi.fn() }));
    vi.doMock("@/lib/cache-invalidation", () => ({ invalidateTaxonomyCache: vi.fn() }));

    const { POST, PATCH, DELETE } = await import("@/app/api/v1/admin/taxonomy/route");

    // Duplicate name/slug -> 409
    mockDb.language.findFirst.mockResolvedValueOnce({ id: "l-hi", name: "Hindi", slug: "hindi" });
    const dupRes = await POST(
      new NextRequest("http://localhost/api/v1/admin/taxonomy", {
        method: "POST",
        body: JSON.stringify({ type: "language", name: "Hindi", slug: "hindi" }),
      })
    );
    expect(dupRes.status).toBe(409);

    // Create Tamil -> 201
    mockDb.language.findFirst.mockResolvedValueOnce(null);
    mockDb.language.create.mockResolvedValueOnce({
      id: "l-ta",
      name: "Tamil",
      slug: "tamil",
      code: "ta",
    });
    const createRes = await POST(
      new NextRequest("http://localhost/api/v1/admin/taxonomy", {
        method: "POST",
        body: JSON.stringify({ type: "language", name: "  Tamil ", slug: "tamil" }),
      })
    );
    expect(createRes.status).toBe(201);

    // Edit Tamil -> 200
    mockDb.language.findUnique.mockResolvedValueOnce({
      id: "l-ta",
      name: "Tamil",
      slug: "tamil",
      code: "ta",
    });
    mockDb.language.findFirst.mockResolvedValueOnce(null);
    mockDb.language.update.mockResolvedValueOnce({
      id: "l-ta",
      name: "Tamil (India)",
      slug: "tamil",
      code: "ta",
      _count: { media: 0 },
    });
    const editRes = await PATCH(
      new NextRequest("http://localhost/api/v1/admin/taxonomy", {
        method: "PATCH",
        body: JSON.stringify({ type: "language", id: "l-ta", name: "Tamil (India)", slug: "tamil" }),
      })
    );
    expect(editRes.status).toBe(200);

    // Delete assigned language without confirm -> 409 IN_USE
    mockDb.language.findUnique.mockResolvedValueOnce({
      id: "l-hi",
      name: "Hindi",
      slug: "hindi",
      code: "hi",
      _count: { media: 2 },
    });
    const inUseRes = await DELETE(
      new NextRequest("http://localhost/api/v1/admin/taxonomy?type=language&id=l-hi", {
        method: "DELETE",
      })
    );
    expect(inUseRes.status).toBe(409);

    // Delete with confirm=true -> 200 & cleans up MediaLanguage
    mockDb.language.findUnique.mockResolvedValueOnce({
      id: "l-hi",
      name: "Hindi",
      slug: "hindi",
      code: "hi",
      _count: { media: 2 },
    });
    const confirmRes = await DELETE(
      new NextRequest(
        "http://localhost/api/v1/admin/taxonomy?type=language&id=l-hi&confirm=true",
        { method: "DELETE" }
      )
    );
    expect(confirmRes.status).toBe(200);
    expect(mockDb.mediaLanguage.deleteMany).toHaveBeenCalledWith({
      where: { languageId: "l-hi" },
    });
  });
});

describe("Admin Media — Multi-Language Assignment (Original, Audio, Subtitles)", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects nonexistent language IDs and saves original/audio/subtitle transactionally", async () => {
    const mockDb = {
      language: {
        findMany: vi.fn(),
      },
      genre: { findMany: vi.fn().mockResolvedValue([]) },
      mood: { findMany: vi.fn().mockResolvedValue([]) },
      media: {
        create: vi.fn().mockResolvedValue({ id: "anime-new", type: "ANIME_MOVIE", title: "Blade" }),
        findUnique: vi.fn().mockResolvedValue({
          id: "anime-new",
          type: "ANIME_MOVIE",
          title: "Blade",
          lockedFields: [],
        }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          id: "anime-new",
          type: "ANIME_MOVIE",
          title: "Blade",
          watchNowLink: null,
          downloadLink: null,
          torrentLink: null,
          genres: [],
          moods: [],
          languages: [
            { languageId: "l-ja", code: "ja", kind: "original", language: { id: "l-ja", name: "Japanese", slug: "japanese" } },
            { languageId: "l-hi", code: "hi", kind: "audio", language: { id: "l-hi", name: "Hindi", slug: "hindi" } },
          ],
        }),
      },
      mediaLanguage: {
        createMany: vi.fn().mockResolvedValue({ count: 2 }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(mockDb)),
    };

    vi.doMock("@/lib/db", () => ({ db: mockDb }));
    vi.doMock("@/lib/admin-auth", () => ({
      requireAdminRole: vi.fn().mockResolvedValue({ user: { id: "admin-1", role: "ADMIN" } }),
    }));
    vi.doMock("@/lib/audit", () => ({ logAuditAction: vi.fn() }));
    vi.doMock("@/lib/cache-invalidation", () => ({
      invalidateMediaCache: vi.fn(),
      invalidateTaxonomyCache: vi.fn(),
    }));
    vi.doMock("@/modules/media/admin-store", () => ({
      adminMediaStore: new Map(),
      findExactFixtureMediaById: vi.fn().mockReturnValue(null),
      invalidateMediaCache: vi.fn(),
    }));

    const { POST } = await import("@/app/api/v1/admin/media/route");
    const { PATCH } = await import("@/app/api/v1/admin/media/[id]/route");

    // Nonexistent language ID -> 400
    mockDb.language.findMany.mockResolvedValueOnce([{ id: "l-ja", slug: "japanese", name: "Japanese", code: "ja" }]);
    const badRes = await POST(
      new NextRequest("http://localhost/api/v1/admin/media", {
        method: "POST",
        body: JSON.stringify({
          type: "ANIME_MOVIE",
          title: "Blade",
          originalLanguageIds: ["l-ja", "missing-lang"],
        }),
      })
    );
    expect(badRes.status).toBe(400);

    // Valid multi-language assignment with deduplication -> 201
    mockDb.language.findMany.mockResolvedValueOnce([
      { id: "l-ja", slug: "japanese", name: "Japanese", code: "ja" },
      { id: "l-hi", slug: "hindi", name: "Hindi", code: "hi" },
    ]);
    const okRes = await POST(
      new NextRequest("http://localhost/api/v1/admin/media", {
        method: "POST",
        body: JSON.stringify({
          type: "ANIME_MOVIE",
          title: "Blade",
          originalLanguageIds: ["l-ja", "l-ja"],
          audioLanguageIds: ["l-hi"],
        }),
      })
    );
    expect(okRes.status).toBe(201);
    expect(mockDb.mediaLanguage.createMany).toHaveBeenCalledWith({
      data: [
        { mediaId: "anime-new", languageId: "l-ja", code: "ja", kind: "original" },
        { mediaId: "anime-new", languageId: "l-hi", code: "hi", kind: "audio" },
      ],
      skipDuplicates: true,
    });

    // Clear audio languages independently on PATCH -> 200
    const clearAudioRes = await PATCH(
      new NextRequest("http://localhost/api/v1/admin/media/anime-new", {
        method: "PATCH",
        body: JSON.stringify({ audioLanguageIds: [] }),
      }),
      { params: Promise.resolve({ id: "anime-new" }) }
    );
    expect(clearAudioRes.status).toBe(200);
    expect(mockDb.mediaLanguage.deleteMany).toHaveBeenCalledWith({
      where: { mediaId: "anime-new", kind: { in: ["audio", "dub"] } },
    });
  });
});

describe("Gemini AI & Rules Parser & Ranker — Language Understanding", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("rulesBasedParse distinguishes general, dubbed audio, original, subtitle, and after-year filters", () => {
    const hindiMovie = rulesBasedParse("Recommend a good Hindi movie.");
    expect(hindiMovie.languages).toContain("hi");
    expect(hindiMovie.content_types).toContain("movie");

    const hindiDubbedAnime = rulesBasedParse("Suggest some anime available in Hindi dubbed.");
    expect(hindiDubbedAnime.audio_languages).toContain("hi");
    expect(hindiDubbedAnime.languages).not.toContain("ja");

    const japaneseOrig = rulesBasedParse("I want Japanese original anime.");
    expect(japaneseOrig.original_languages).toContain("ja");

    const spanishSubs = rulesBasedParse("Movie with Spanish subtitles");
    expect(spanishSubs.subtitle_languages).toContain("es");

    const combined = rulesBasedParse("Find a motivational Japanese anime released after 2015.");
    expect(combined.moods).toContain("motivational");
    expect(combined.languages).toContain("ja");
    expect(combined.years).toContain(2016);
    expect(combined.years).not.toContain(2015);
  });

  it("rankCandidates enforces strict dubbed audio vs subtitle separation and OR language matching", () => {
    // Asking for Hindi dubbed audio MUST exclude anime-ja-only (which only has Hindi subtitles)
    const dubIntent = {
      ...emptyIntent(),
      audio_languages: ["hi"],
    };
    const dubResults = rankCandidates(sampleCatalog, dubIntent);
    expect(dubResults.map((r) => r.media.id)).toEqual(["anime-hindi-dubbed"]);

    // Asking for Hindi OR English returns both Hindi and English titles
    const orIntent = {
      ...emptyIntent(),
      languages: ["hindi", "english"],
    };
    const orResults = rankCandidates(sampleCatalog, orIntent);
    expect(orResults.map((r) => r.media.id)).toContain("hindi-happy-short");
    expect(orResults.map((r) => r.media.id)).toContain("english-comedy");
    expect(orResults.map((r) => r.media.id)).not.toContain("korean-thriller");

    // Combined mood + Hindi + under 2 hours
    const happyHindi = {
      ...emptyIntent(),
      content_types: ["movie"],
      moods: ["happy"],
      languages: ["hi"],
      max_runtime_minutes: 120,
    };
    const happyHindiRes = rankCandidates(sampleCatalog, happyHindi);
    expect(happyHindiRes.map((r) => r.media.id)).toEqual(["hindi-happy-short"]);
  });

  it("Gemini adapter includes Available Languages in prompt and parses language distinctions", async () => {
    let sentPayload = "";
    globalThis.fetch = vi.fn().mockImplementation(async (_u, init) => {
      sentPayload = String(init?.body ?? "");
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      content_types: ["anime_movie", "anime_series"],
                      genres: [],
                      moods: [],
                      similar_to: [],
                      max_runtime_minutes: null,
                      min_runtime_minutes: null,
                      languages: [],
                      original_languages: [],
                      audio_languages: ["hindi"],
                      subtitle_languages: [],
                      years: [],
                      avoid: [],
                      tone: null,
                      confidence: 0.94,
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

    const adapter = new GeminiLLMAdapter("test-key", "gemini-2.5-flash", 5000);
    const parsed = await adapter.parseIntent("Suggest some anime available in Hindi dubbed.", {
      availableLanguages: [
        { slug: "hindi", code: "hi", name: "Hindi" },
        { slug: "japanese", code: "ja", name: "Japanese" },
      ],
    });

    expect(sentPayload).toContain("hindi/hi (Hindi)");
    expect(parsed).toMatchObject({ audio_languages: ["hindi"] });
  });
});

describe("Recommendations Query API — Language Validation & Empty State", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects unsupported language identifiers cleanly with honest empty-state message", async () => {
    vi.doMock("@/lib/db", () => ({
      db: {
        siteSetting: {
          findUnique: vi.fn().mockResolvedValue({ key: "ai_finder_enabled", value: true }),
        },
        memoryItem: { findMany: vi.fn().mockResolvedValue([]) },
        media: { findMany: vi.fn().mockResolvedValue([]) },
        mediaAvailability: { findFirst: vi.fn().mockResolvedValue(null) },
        recommendationEvent: { createMany: vi.fn().mockResolvedValue({ count: 0 }) },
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
      getClientIdentifier: vi.fn().mockResolvedValue("sess-1"),
    }));
    vi.doMock("@/modules/media/service", () => ({
      getTaxonomies: vi.fn().mockResolvedValue({
        genres: [],
        moods: [],
        languages: [{ slug: "hindi", code: "hi", name: "Hindi", count: 1 }],
      }),
      getMediaList: vi.fn().mockResolvedValue({
        items: sampleCatalog,
        pagination: { page: 1, limit: 50, total: sampleCatalog.length, totalPages: 1 },
      }),
    }));
    vi.doMock("@/modules/ai/intent-parser", () => ({
      parseIntent: vi.fn().mockResolvedValue({
        intent: {
          ...emptyIntent(),
          languages: ["klingon"],
          confidence: 0.85,
        },
        usedAI: true,
        latencyMs: 12,
      }),
    }));

    const { POST } = await import("@/app/api/v1/recommendations/query/route");
    const res = await POST(
      new NextRequest("http://localhost/api/v1/recommendations/query", {
        method: "POST",
        body: JSON.stringify({ query: "Show me Klingon movies" }),
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.items).toEqual([]);
    expect(data.explanation).toBe(
      "No titles matching your selected language are currently available in the WatchPilot catalogue."
    );
  });
});
