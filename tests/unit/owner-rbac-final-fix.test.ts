import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

describe("Final OWNER RBAC Fixes — Landing Pages & Media Availability", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("enforces OWNER, ADMIN, EDITOR access and 401/403 blocks on PATCH /api/v1/admin/landing-pages/[id]", async () => {
    let currentUser: any = null;

    vi.doMock("@/lib/user-auth", () => ({
      getAuthenticatedUser: vi.fn(async () => currentUser),
    }));
    vi.doMock("@/lib/db", () => ({
      db: {
        landingPage: {
          findUnique: vi.fn().mockResolvedValue({
            id: "lp-1",
            slug: "top-anime",
            title: "Old Title",
            intro: "A".repeat(80),
            published: false,
            itemCount: 10,
          }),
          update: vi.fn().mockResolvedValue({
            id: "lp-1",
            slug: "top-anime",
            title: "Updated Title",
          }),
        },
        auditLog: { create: vi.fn() },
      },
    }));

    const { PATCH } = await import("@/app/api/v1/admin/landing-pages/[id]/route");

    const makeReq = () =>
      new NextRequest("http://localhost/api/v1/admin/landing-pages/lp-1", {
        method: "PATCH",
        body: JSON.stringify({ title: "Updated Title" }),
      });

    // Anonymous -> 401
    currentUser = null;
    expect((await PATCH(makeReq(), { params: Promise.resolve({ id: "lp-1" }) })).status).toBe(401);

    // Regular USER -> 403
    currentUser = { id: "u-1", email: "u@example.com", role: "USER", isOwner: false };
    expect((await PATCH(makeReq(), { params: Promise.resolve({ id: "lp-1" }) })).status).toBe(403);

    // EDITOR -> 200
    currentUser = { id: "ed-1", email: "ed@example.com", role: "EDITOR", isOwner: false };
    expect((await PATCH(makeReq(), { params: Promise.resolve({ id: "lp-1" }) })).status).toBe(200);

    // ADMIN -> 200
    currentUser = { id: "adm-1", email: "adm@example.com", role: "ADMIN", isOwner: false };
    expect((await PATCH(makeReq(), { params: Promise.resolve({ id: "lp-1" }) })).status).toBe(200);

    // OWNER -> 200
    currentUser = { id: "own-1", email: "owner@example.com", role: "OWNER", isOwner: true };
    expect((await PATCH(makeReq(), { params: Promise.resolve({ id: "lp-1" }) })).status).toBe(200);
  });

  it("enforces OWNER/ADMIN/EDITOR access and blocks anonymous (401) & USER (403) on /api/v1/admin/media/[id]/availability GET, POST, DELETE", async () => {
    let currentUser: any = null;

    vi.doMock("@/lib/user-auth", () => ({
      getAuthenticatedUser: vi.fn(async () => currentUser),
    }));
    vi.doMock("@/adapters/availability/validator", () => ({
      validateWatchUrl: vi.fn().mockResolvedValue({
        isValid: true,
        normalizedUrl: "https://www.netflix.com/title/123",
        domain: "netflix.com",
      }),
    }));
    vi.doMock("@/lib/cache-invalidation", () => ({
      invalidateMediaCache: vi.fn(),
    }));
    vi.doMock("@/lib/db", () => ({
      db: {
        mediaAvailability: {
          findMany: vi.fn().mockResolvedValue([]),
          create: vi.fn().mockResolvedValue({
            id: "av-1",
            mediaId: "m-1",
            provider: { name: "Netflix" },
          }),
          delete: vi.fn().mockResolvedValue({ id: "av-1" }),
        },
        provider: {
          findFirst: vi.fn().mockResolvedValue({ id: "p-1", name: "Netflix" }),
        },
        auditLog: { create: vi.fn() },
      },
    }));

    const { GET, POST, DELETE } = await import(
      "@/app/api/v1/admin/media/[id]/availability/route"
    );

    const getReq = () =>
      new NextRequest("http://localhost/api/v1/admin/media/m-1/availability");
    const postReq = () =>
      new NextRequest("http://localhost/api/v1/admin/media/m-1/availability", {
        method: "POST",
        body: JSON.stringify({
          provider: "Netflix",
          url: "https://www.netflix.com/title/123",
          region: "IN",
        }),
      });
    const delReq = () =>
      new NextRequest(
        "http://localhost/api/v1/admin/media/m-1/availability?availabilityId=av-1",
        { method: "DELETE" }
      );

    // Anonymous -> 401 on GET, POST, DELETE
    currentUser = null;
    expect((await GET(getReq(), { params: Promise.resolve({ id: "m-1" }) })).status).toBe(401);
    expect((await POST(postReq(), { params: Promise.resolve({ id: "m-1" }) })).status).toBe(401);
    expect((await DELETE(delReq(), { params: Promise.resolve({ id: "m-1" }) })).status).toBe(401);

    // USER -> 403 on GET, POST, DELETE
    currentUser = { id: "u-1", email: "user@example.com", role: "USER", isOwner: false };
    expect((await GET(getReq(), { params: Promise.resolve({ id: "m-1" }) })).status).toBe(403);
    expect((await POST(postReq(), { params: Promise.resolve({ id: "m-1" }) })).status).toBe(403);
    expect((await DELETE(delReq(), { params: Promise.resolve({ id: "m-1" }) })).status).toBe(403);

    // OWNER -> 200 on GET, POST, DELETE
    currentUser = { id: "own-1", email: "owner@example.com", role: "OWNER", isOwner: true };
    expect((await GET(getReq(), { params: Promise.resolve({ id: "m-1" }) })).status).toBe(200);
    expect((await POST(postReq(), { params: Promise.resolve({ id: "m-1" }) })).status).toBe(200);
    expect((await DELETE(delReq(), { params: Promise.resolve({ id: "m-1" }) })).status).toBe(200);
  });
});

describe("Email Webhook Resend Compatibility, Secret Safety & Normalized Owner Resolution", () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("sends Resend-compatible Bearer authorization and never exposes tokens/keys when delivery fails", async () => {
    process.env.WATCHPILOT_OWNER_EMAIL = "owner@watchpilot.example";
    process.env.EMAIL_SERVER = "https://api.resend.com/emails";
    process.env.EMAIL_API_KEY = "re_test_secret_api_key_999";
    process.env.EMAIL_FROM = "WatchPilot <no-reply@watchpilot.example>";

    let capturedAuthHeader = "";
    let capturedBody: Record<string, unknown> = {};
    globalThis.fetch = vi.fn().mockImplementation(async (_url, init) => {
      const headers = init?.headers as Record<string, string>;
      capturedAuthHeader = headers.Authorization;
      capturedBody = JSON.parse(String(init?.body ?? "{}"));
      return new Response("Upstream error", { status: 500 });
    });

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    vi.doMock("@/lib/user-auth", () => ({
      getAuthenticatedUser: vi.fn().mockResolvedValue({
        id: "owner-1",
        email: "owner@watchpilot.example",
        role: "OWNER",
        isOwner: true,
      }),
    }));
    const mockDb: any = {
      staffInvitation: {
        updateMany: vi.fn(),
        create: vi.fn().mockResolvedValue({
          id: "inv-99",
          email: "staff@example.com",
          name: "Staff",
          role: "EDITOR",
          expiresAt: new Date(Date.now() + 86_400_000),
          createdAt: new Date(),
        }),
      },
      auditLog: { create: vi.fn() },
      $transaction: vi.fn(async (cb: (tx: any) => Promise<any>) => cb(mockDb)),
    };
    vi.doMock("@/lib/db", () => ({ db: mockDb }));

    const { POST } = await import("@/app/api/v1/admin/staff/invite/route");
    const res = await POST(
      new NextRequest("http://localhost/api/v1/admin/staff/invite", {
        method: "POST",
        body: JSON.stringify({ email: "staff@example.com", name: "Staff", role: "EDITOR" }),
      })
    );

    expect(res.status).toBe(201);
    expect(capturedAuthHeader).toBe("Bearer re_test_secret_api_key_999");
    expect(capturedBody).toMatchObject({
      from: "WatchPilot <no-reply@watchpilot.example>",
      to: "staff@example.com",
    });

    const jsonText = JSON.stringify(await res.json());
    expect(jsonText).not.toContain("token=");
    expect(jsonText).not.toContain("re_test_secret_api_key_999");

    const logDump = warnSpy.mock.calls.flat().join(" ");
    expect(logDump).not.toContain("token=");
    expect(logDump).not.toContain("re_test_secret_api_key_999");
  });

  it("normalizes WATCHPILOT_OWNER_EMAIL without mutating DB role and ignores x-user-role: OWNER spoofing", async () => {
    vi.resetModules();
    vi.doUnmock("@/lib/user-auth");
    vi.doUnmock("@/lib/env");
    process.env.WATCHPILOT_OWNER_EMAIL = "  Owner@WatchPilot.Example  ";

    vi.doMock("@/lib/auth", () => ({
      auth: vi.fn().mockResolvedValue({
        user: { id: "owner-db-id", email: "owner@watchpilot.example", sessionVersion: 1 },
      }),
    }));
    vi.doMock("@/lib/db", () => ({
      db: {
        user: {
          findUnique: vi.fn().mockResolvedValue({
            id: "owner-db-id",
            email: "owner@watchpilot.example",
            displayName: "Primary Owner",
            role: "ADMIN", // existing DB role untouched!
            status: "ACTIVE",
            sessionVersion: 1,
            region: "IN",
          }),
        },
      },
    }));

    const { getAuthenticatedUser } = await import("@/lib/user-auth");
    const ownerUser = await getAuthenticatedUser(
      new NextRequest("http://localhost/api/v1/admin/staff", {
        headers: { "x-user-role": "USER", "x-user-id": "spoofed" },
      })
    );

    expect(ownerUser).not.toBeNull();
    expect(ownerUser!.id).toBe("owner-db-id");
    expect(ownerUser!.role).toBe("OWNER");
    expect(ownerUser!.dbRole).toBe("ADMIN");
    expect(ownerUser!.isOwner).toBe(true);
  });
});
