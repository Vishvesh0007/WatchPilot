import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

describe("Critical Admin Authorization Security Regression Suite", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("ignores x-user-id and x-user-role headers and fails closed when unauthenticated", async () => {
    vi.doMock("@/lib/auth", () => ({
      auth: vi.fn().mockResolvedValue(null),
    }));
    vi.doMock("@/lib/db", () => ({
      db: {
        user: {
          findUnique: vi.fn(),
        },
      },
    }));

    const { getAuthenticatedUser } = await import("@/lib/user-auth");
    const spoofedReq = new NextRequest("http://localhost/api/v1/admin/providers", {
      headers: {
        "x-user-id": "attacker-id",
        "x-user-role": "ADMIN",
        "x-user-email": "admin@watchpilot.example",
      },
    });

    const user = await getAuthenticatedUser(spoofedReq);
    expect(user).toBeNull();
  });

  it("uses DB role even if USER sends x-user-role: ADMIN header", async () => {
    vi.doMock("@/lib/auth", () => ({
      auth: vi.fn().mockResolvedValue({
        user: { id: "user-123", email: "regular@example.com" },
      }),
    }));
    vi.doMock("@/lib/db", () => ({
      db: {
        user: {
          findUnique: vi.fn().mockResolvedValue({
            id: "user-123",
            email: "regular@example.com",
            displayName: "Regular",
            role: "USER",
            region: "IN",
          }),
        },
      },
    }));

    const { requireAdminRole } = await import("@/lib/admin-auth");
    const req = new NextRequest("http://localhost/api/v1/admin/providers", {
      headers: { "x-user-role": "ADMIN" },
    });

    const result = await requireAdminRole(req, ["ADMIN"]);
    expect(result.errorResponse).toBeDefined();
    expect(result.errorResponse!.status).toBe(403);
  });

  it("rejects signup with role: ADMIN and assigns USER for admin-named emails", async () => {
    vi.doUnmock("@/lib/auth");
    vi.doMock("next-auth", () => ({
      default: () => ({ handlers: {}, signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn() }),
    }));
    vi.doMock("next-auth/providers/credentials", () => ({
      default: (opts: unknown) => opts,
    }));
    const createMock = vi.fn().mockResolvedValue({
      id: "new-user-1",
      email: "admin-wannabe@example.com",
      displayName: "admin-wannabe",
      role: "USER",
      region: "IN",
    });

    vi.doMock("@/lib/db", () => ({
      db: {
        user: {
          findUnique: vi.fn().mockResolvedValue(null),
          create: createMock,
        },
      },
    }));

    const { authorizeCredentials } = await import("@/lib/auth");

    // 1. Submitting role: "ADMIN" is strictly rejected
    const injected = await authorizeCredentials({
      email: "attacker@example.com",
      role: "ADMIN",
    });
    expect(injected).toBeNull();
    expect(createMock).not.toHaveBeenCalled();

    // 2. Email containing "admin" still gets role: "USER"
    const adminEmailUser = await authorizeCredentials({
      email: "admin-wannabe@example.com",
    });
    expect(adminEmailUser).not.toBeNull();
    expect(adminEmailUser!.role).toBe("USER");
    expect(createMock).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: "admin-wannabe@example.com",
        role: "USER",
      }),
    });
  });

  it("denies USER self-promotion on PATCH /api/v1/admin/users/[id]", async () => {
    vi.doMock("@/lib/user-auth", () => ({
      getAuthenticatedUser: vi.fn().mockResolvedValue({
        id: "user-123",
        email: "user@example.com",
        displayName: "User",
        role: "USER",
        region: "IN",
      }),
    }));
    vi.doMock("@/lib/db", () => ({
      db: { user: { update: vi.fn() } },
    }));

    const { PATCH } = await import("@/app/api/v1/admin/users/[id]/route");
    const req = new NextRequest("http://localhost/api/v1/admin/users/user-123", {
      method: "PATCH",
      body: JSON.stringify({ role: "ADMIN" }),
    });

    const res = await PATCH(req, { params: Promise.resolve({ id: "user-123" }) });
    expect(res.status).toBe(403);
  });

  it("enforces 401/403 and allows ADMIN on assets, landing-pages, and providers APIs", async () => {
    let currentUser: any = null;
    vi.doMock("@/lib/user-auth", () => ({
      getAuthenticatedUser: vi.fn(async () => currentUser),
    }));
    vi.doMock("@/lib/db", () => ({
      db: {
        asset: { findMany: vi.fn().mockResolvedValue([]) },
        landingPage: { findMany: vi.fn().mockResolvedValue([]) },
        provider: { findMany: vi.fn().mockResolvedValue([]) },
      },
    }));

    const assetsRoute = await import("@/app/api/v1/admin/assets/route");
    const landingRoute = await import("@/app/api/v1/admin/landing-pages/route");
    const providersRoute = await import("@/app/api/v1/admin/providers/route");

    // 1. Anonymous -> 401 on GET and POST
    currentUser = null;
    expect((await assetsRoute.GET(new NextRequest("http://localhost/api/v1/admin/assets"))).status).toBe(401);
    expect((await assetsRoute.POST(new NextRequest("http://localhost/api/v1/admin/assets", { method: "POST" }))).status).toBe(401);
    expect((await landingRoute.GET(new NextRequest("http://localhost/api/v1/admin/landing-pages"))).status).toBe(401);
    expect((await landingRoute.POST(new NextRequest("http://localhost/api/v1/admin/landing-pages", { method: "POST" }))).status).toBe(401);
    expect((await providersRoute.GET(new NextRequest("http://localhost/api/v1/admin/providers"))).status).toBe(401);
    expect((await providersRoute.POST(new NextRequest("http://localhost/api/v1/admin/providers", { method: "POST" }))).status).toBe(401);

    // 2. Regular USER -> 403 on GET and POST
    currentUser = { id: "u1", email: "u1@example.com", displayName: "U1", role: "USER", region: "IN" };
    expect((await assetsRoute.GET(new NextRequest("http://localhost/api/v1/admin/assets"))).status).toBe(403);
    expect((await assetsRoute.POST(new NextRequest("http://localhost/api/v1/admin/assets", { method: "POST" }))).status).toBe(403);
    expect((await landingRoute.GET(new NextRequest("http://localhost/api/v1/admin/landing-pages"))).status).toBe(403);
    expect((await landingRoute.POST(new NextRequest("http://localhost/api/v1/admin/landing-pages", { method: "POST" }))).status).toBe(403);
    expect((await providersRoute.GET(new NextRequest("http://localhost/api/v1/admin/providers"))).status).toBe(403);
    expect((await providersRoute.POST(new NextRequest("http://localhost/api/v1/admin/providers", { method: "POST" }))).status).toBe(403);

    // 3. Valid ADMIN -> 200 on GET
    currentUser = { id: "a1", email: "owner@example.com", displayName: "Admin", role: "ADMIN", region: "IN" };
    expect((await assetsRoute.GET(new NextRequest("http://localhost/api/v1/admin/assets"))).status).toBe(200);
    expect((await landingRoute.GET(new NextRequest("http://localhost/api/v1/admin/landing-pages"))).status).toBe(200);
    expect((await providersRoute.GET(new NextRequest("http://localhost/api/v1/admin/providers"))).status).toBe(200);
  });
});
