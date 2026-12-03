import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { normalizeGenreSlug, validateGenreIds } from "../../src/modules/media/genre-helpers";
import { GET as getTaxonomy, POST as createTaxonomy, PATCH as updateTaxonomy, DELETE as deleteTaxonomy } from "../../src/app/api/v1/admin/taxonomy/route";
import { POST as createMedia } from "../../src/app/api/v1/admin/media/route";
import { PATCH as updateMedia } from "../../src/app/api/v1/admin/media/[id]/route";
import { cache } from "../../src/lib/cache";

const { mockRequireAdminRole, mockDb } = vi.hoisted(() => {
  return {
    mockRequireAdminRole: vi.fn(),
    mockDb: {
      genre: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      mood: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      mediaGenre: {
        deleteMany: vi.fn(),
        createMany: vi.fn(),
      },
      mediaMood: {
        deleteMany: vi.fn(),
      },
      media: {
        findUnique: vi.fn(),
        findUniqueOrThrow: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      $transaction: vi.fn(),
    },
  };
});

vi.mock("@/lib/admin-auth", () => ({
  requireAdminRole: mockRequireAdminRole,
}));

vi.mock("@/lib/audit", () => ({
  logAuditAction: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/db", () => ({
  db: mockDb,
}));

describe("Genre Management, Assignment & Discovery System", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cache.clearMemory();
    mockRequireAdminRole.mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN" },
      errorResponse: null,
    });
    mockDb.$transaction.mockImplementation(async (cb: (tx: typeof mockDb) => Promise<unknown>) =>
      cb(mockDb)
    );
  });

  it("normalizes genre slugs cleanly", () => {
    expect(normalizeGenreSlug("  Science Fiction! ")).toBe("science-fiction");
    expect(normalizeGenreSlug("Sci-Fi")).toBe("sci-fi");
  });

  it("rejects duplicate genre names or slugs with 409", async () => {
    mockDb.genre.findFirst.mockResolvedValueOnce({
      id: "g-1",
      name: "Action",
      slug: "action",
    });

    const req = new NextRequest("http://localhost/api/v1/admin/taxonomy", {
      method: "POST",
      body: JSON.stringify({ type: "genre", name: "Action", slug: "action" }),
    });

    const res = await createTaxonomy(req);
    expect(res.status).toBe(409);
  });

  it("creates and updates a genre and invalidates taxonomy cache", async () => {
    await cache.set("taxonomies:all", { genres: [], moods: [], languages: [] }, 300);

    mockDb.genre.findFirst.mockResolvedValueOnce(null);
    mockDb.genre.create.mockResolvedValueOnce({
      id: "g-new",
      name: "Cyberpunk",
      slug: "cyberpunk",
    });

    const createReq = new NextRequest("http://localhost/api/v1/admin/taxonomy", {
      method: "POST",
      body: JSON.stringify({ type: "genre", name: "  Cyberpunk  ", slug: "cyberpunk" }),
    });
    const createRes = await createTaxonomy(createReq);
    expect(createRes.status).toBe(201);
    const createdJson = await createRes.json();
    expect(createdJson.item.name).toBe("Cyberpunk");
    expect(await cache.get("taxonomies:all")).toBeNull();

    // Edit genre
    mockDb.genre.findUnique.mockResolvedValueOnce({ id: "g-new", name: "Cyberpunk", slug: "cyberpunk" });
    mockDb.genre.findFirst.mockResolvedValueOnce(null);
    mockDb.genre.update.mockResolvedValueOnce({
      id: "g-new",
      name: "Cyberpunk Noir",
      slug: "cyberpunk-noir",
      _count: { media: 2 },
    });

    const patchReq = new NextRequest("http://localhost/api/v1/admin/taxonomy", {
      method: "PATCH",
      body: JSON.stringify({ type: "genre", id: "g-new", name: "Cyberpunk Noir", slug: "cyberpunk-noir" }),
    });
    const patchRes = await updateTaxonomy(patchReq);
    expect(patchRes.status).toBe(200);
    const patchedJson = await patchRes.json();
    expect(patchedJson.item.count).toBe(2);
  });

  it("requires confirmation when deleting an in-use genre and deletes cleanly when unused or confirmed", async () => {
    mockDb.genre.findUnique.mockResolvedValueOnce({
      id: "g-1",
      name: "Action",
      slug: "action",
      _count: { media: 3 },
    });

    const unconfirmedReq = new NextRequest(
      "http://localhost/api/v1/admin/taxonomy?type=genre&id=g-1",
      { method: "DELETE" }
    );
    const unconfirmedRes = await deleteTaxonomy(unconfirmedReq);
    expect(unconfirmedRes.status).toBe(409);

    mockDb.genre.findUnique.mockResolvedValueOnce({
      id: "g-1",
      name: "Action",
      slug: "action",
      _count: { media: 3 },
    });
    const confirmedReq = new NextRequest(
      "http://localhost/api/v1/admin/taxonomy?type=genre&id=g-1&confirm=true",
      { method: "DELETE" }
    );
    const confirmedRes = await deleteTaxonomy(confirmedReq);
    expect(confirmedRes.status).toBe(200);
    expect(mockDb.mediaGenre.deleteMany).toHaveBeenCalledWith({ where: { genreId: "g-1" } });
    expect(mockDb.genre.delete).toHaveBeenCalledWith({ where: { id: "g-1" } });
  });

  it("enforces RBAC on genre endpoints", async () => {
    mockRequireAdminRole.mockResolvedValueOnce({
      user: null,
      errorResponse: new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 }),
    });
    const req = new NextRequest("http://localhost/api/v1/admin/taxonomy");
    const res = await getTaxonomy(req);
    expect(res.status).toBe(403);
  });

  it("validates genreIds and rejects non-existent IDs", async () => {
    mockDb.genre.findMany.mockResolvedValueOnce([{ id: "g-1" }]);
    const check = await validateGenreIds(["g-1", "g-missing", "g-1"]);
    expect(check).toEqual({ valid: false, invalidIds: ["g-missing"] });

    mockDb.genre.findMany.mockResolvedValueOnce([{ id: "g-1" }, { id: "g-2" }]);
    const okCheck = await validateGenreIds(["g-1", "g-2", "g-1"]);
    expect(okCheck).toEqual({ valid: true, uniqueIds: ["g-1", "g-2"] });
  });

  it("creates an anime movie with multiple genres transactionally and rejects invalid genreIds", async () => {
    mockDb.genre.findMany.mockResolvedValueOnce([{ id: "g-1" }]);
    const badReq = new NextRequest("http://localhost/api/v1/admin/media", {
      method: "POST",
      body: JSON.stringify({
        type: "ANIME_MOVIE",
        title: "Invalid Genre Anime",
        genreIds: ["g-1", "bad-id"],
      }),
    });
    const badRes = await createMedia(badReq);
    expect(badRes.status).toBe(400);

    mockDb.genre.findMany.mockResolvedValueOnce([{ id: "g-1" }, { id: "g-2" }]);
    mockDb.media.create.mockResolvedValueOnce({
      id: "anime-1",
      type: "ANIME_MOVIE",
      title: "Spirited Odyssey",
    });
    mockDb.media.findUniqueOrThrow.mockResolvedValueOnce({
      id: "anime-1",
      type: "ANIME_MOVIE",
      title: "Spirited Odyssey",
      originalTitle: null,
      synopsis: null,
      releaseDate: null,
      runtimeMinutes: null,
      originCountry: null,
      rating: null,
      posterUrl: null,
      backdropUrl: null,
      trailerUrl: null,
      watchNowLink: null,
      downloadLink: null,
      torrentLink: null,
      hidden: false,
      lockedFields: [],
      genres: [
        { genre: { id: "g-1", name: "Animation", slug: "animation" } },
        { genre: { id: "g-2", name: "Fantasy", slug: "fantasy" } },
      ],
    });

    const okReq = new NextRequest("http://localhost/api/v1/admin/media", {
      method: "POST",
      body: JSON.stringify({
        type: "ANIME_MOVIE",
        title: "Spirited Odyssey",
        genreIds: ["g-1", "g-2", "g-1"],
      }),
    });
    const okRes = await createMedia(okReq);
    expect(okRes.status).toBe(201);
    expect(mockDb.mediaGenre.createMany).toHaveBeenCalledWith({
      data: [
        { mediaId: "anime-1", genreId: "g-1" },
        { mediaId: "anime-1", genreId: "g-2" },
      ],
      skipDuplicates: true,
    });
  });

  it("replaces and clears assigned genres on PATCH transactionally", async () => {
    mockDb.media.findUnique.mockResolvedValueOnce({
      id: "m-1",
      type: "MOVIE",
      title: "Test Movie",
      lockedFields: [],
    });
    mockDb.media.findUniqueOrThrow.mockResolvedValueOnce({
      id: "m-1",
      type: "MOVIE",
      title: "Test Movie",
      watchNowLink: null,
      downloadLink: null,
      torrentLink: null,
      genres: [],
    });

    const clearReq = new NextRequest("http://localhost/api/v1/admin/media/m-1", {
      method: "PATCH",
      body: JSON.stringify({ genreIds: [] }),
    });
    const clearRes = await updateMedia(clearReq, { params: Promise.resolve({ id: "m-1" }) });
    expect(clearRes.status).toBe(200);
    expect(mockDb.mediaGenre.deleteMany).toHaveBeenCalledWith({ where: { mediaId: "m-1" } });
    expect(mockDb.mediaGenre.createMany).not.toHaveBeenCalled();
  });
});
