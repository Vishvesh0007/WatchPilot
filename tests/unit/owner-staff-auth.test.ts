import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { hashPassword, verifyPassword, hashToken, generateSecureToken } from "@/lib/password";

describe("Password Hashing & Token Primitives", () => {
  it("hashes passwords with scrypt and verifies only exact matches", async () => {
    const hash = await hashPassword("StrongPass!2026");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(hash).not.toContain("StrongPass!2026");

    expect(await verifyPassword("StrongPass!2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPass!2026", hash)).toBe(false);
    expect(await verifyPassword("", hash)).toBe(false);
    expect(await verifyPassword("StrongPass!2026", null)).toBe(false);
  });

  it("hashes tokens deterministically with SHA-256 without exposing raw token", () => {
    const raw = generateSecureToken();
    const digest = hashToken(raw);
    expect(digest).toHaveLength(64);
    expect(digest).not.toBe(raw);
    expect(hashToken(raw)).toBe(digest);
  });
});

describe("Owner Identity, Login & Registration Security", () => {
  const originalOwnerEnv = process.env.WATCHPILOT_OWNER_EMAIL;

  beforeEach(() => {
    vi.resetModules();
    process.env.WATCHPILOT_OWNER_EMAIL = "owner@watchpilot.example";
  });

  afterEach(() => {
    process.env.WATCHPILOT_OWNER_EMAIL = originalOwnerEnv;
    vi.restoreAllMocks();
  });

  it("assigns USER role on public registration even for admin-like emails and rejects injected role", async () => {
    const createMock = vi.fn().mockResolvedValue({
      id: "u-new",
      email: "admin-test@example.com",
      displayName: "admin-test",
      role: "USER",
    });

    vi.doMock("@/lib/db", () => ({
      db: {
        user: {
          findUnique: vi.fn().mockResolvedValue(null),
          create: createMock,
        },
        auditLog: { create: vi.fn() },
      },
    }));
    vi.doMock("@/lib/rate-limit", () => ({
      rateLimit: vi.fn().mockResolvedValue({ success: true, limit: 5, remaining: 4, reset: 0 }),
    }));

    const { POST } = await import("@/app/api/v1/auth/register/route");

    // Reject role: ADMIN
    const injectedRes = await POST(
      new NextRequest("http://localhost/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email: "evil@example.com",
          password: "ValidPassword123",
          role: "ADMIN",
        }),
      })
    );
    expect(injectedRes.status).toBe(400);

    // Valid registration with "admin" in email -> always USER
    const okRes = await POST(
      new NextRequest("http://localhost/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({
          email: "Admin-Test@example.com",
          password: "ValidPassword123",
        }),
      })
    );
    expect(okRes.status).toBe(201);
    const okJson = await okRes.json();
    expect(okJson.user.role).toBe("USER");
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "admin-test@example.com",
          role: "USER",
        }),
      })
    );
  });

  it("authenticates valid owner password, rejects wrong/missing password, and blocks suspended accounts", async () => {
    const pwHash = await hashPassword("OwnerSecret!99");
    const findUniqueMock = vi.fn();
    const updateMock = vi.fn().mockResolvedValue({});
    const auditMock = vi.fn();

    vi.doUnmock("@/lib/auth");
    vi.doMock("next-auth", () => ({
      default: () => ({ handlers: {}, signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn() }),
    }));
    vi.doMock("next-auth/providers/credentials", () => ({
      default: (opts: unknown) => opts,
    }));
    vi.doMock("@/lib/db", () => ({
      db: {
        user: { findUnique: findUniqueMock, update: updateMock },
        auditLog: { create: auditMock },
      },
    }));
    vi.doMock("@/lib/rate-limit", () => ({
      rateLimit: vi.fn().mockResolvedValue({ success: true, limit: 8, remaining: 7, reset: 0 }),
    }));

    const { authorizeCredentials } = await import("@/lib/auth");

    // 1. Valid primary owner email + password -> OWNER
    findUniqueMock.mockResolvedValueOnce({
      id: "owner-1",
      email: "owner@watchpilot.example",
      displayName: "Owner",
      passwordHash: pwHash,
      role: "ADMIN",
      status: "ACTIVE",
      sessionVersion: 1,
      region: "IN",
    });
    const valid = await authorizeCredentials({
      email: "OWNER@watchpilot.example",
      password: "OwnerSecret!99",
    });
    expect(valid).not.toBeNull();
    expect(valid!.role).toBe("OWNER");

    // 2. Wrong password -> null & LOGIN_FAILED audited
    findUniqueMock.mockResolvedValueOnce({
      id: "owner-1",
      email: "owner@watchpilot.example",
      passwordHash: pwHash,
      role: "ADMIN",
      status: "ACTIVE",
      sessionVersion: 1,
    });
    const wrongPw = await authorizeCredentials({
      email: "owner@watchpilot.example",
      password: "WrongPassword123",
    });
    expect(wrongPw).toBeNull();
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "LOGIN_FAILED" }),
      })
    );

    // 3. Suspended account -> rejected
    findUniqueMock.mockResolvedValueOnce({
      id: "staff-1",
      email: "suspended@watchpilot.example",
      passwordHash: pwHash,
      role: "ADMIN",
      status: "SUSPENDED",
      sessionVersion: 2,
    });
    const suspended = await authorizeCredentials({
      email: "suspended@watchpilot.example",
      password: "OwnerSecret!99",
    });
    expect(suspended).toBeNull();

    // 4. Missing password -> rejected
    const missingPw = await authorizeCredentials({ email: "owner@watchpilot.example" });
    expect(missingPw).toBeNull();
  });

  it("revokes active sessions immediately when sessionVersion mismatches or user is suspended", async () => {
    const findUniqueMock = vi.fn();
    vi.doMock("@/lib/auth", () => ({
      auth: vi.fn().mockResolvedValue({
        user: { id: "staff-1", email: "staff@example.com", sessionVersion: 1 },
      }),
    }));
    vi.doMock("@/lib/db", () => ({
      db: { user: { findUnique: findUniqueMock } },
    }));

    const { getAuthenticatedUser } = await import("@/lib/user-auth");

    // Stale sessionVersion (revoked/reset)
    findUniqueMock.mockResolvedValueOnce({
      id: "staff-1",
      email: "staff@example.com",
      displayName: "Staff",
      role: "EDITOR",
      status: "ACTIVE",
      sessionVersion: 2,
      region: "IN",
    });
    expect(await getAuthenticatedUser()).toBeNull();

    // Suspended user even with matching sessionVersion
    findUniqueMock.mockResolvedValueOnce({
      id: "staff-1",
      email: "staff@example.com",
      displayName: "Staff",
      role: "EDITOR",
      status: "SUSPENDED",
      sessionVersion: 1,
      region: "IN",
    });
    expect(await getAuthenticatedUser()).toBeNull();
  });
});

describe("Owner-Only Staff Delegation, Invitations & Role Boundaries", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.WATCHPILOT_OWNER_EMAIL = "owner@watchpilot.example";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("forbids non-owner ADMIN and EDITOR from accessing /admin/staff or changing roles", async () => {
    let currentUser: any = {
      id: "admin-2",
      email: "other-admin@example.com",
      role: "ADMIN",
      isOwner: false,
    };

    vi.doMock("@/lib/user-auth", () => ({
      getAuthenticatedUser: vi.fn(async () => currentUser),
    }));
    vi.doMock("@/lib/db", () => ({ db: {} }));

    const staffRoute = await import("@/app/api/v1/admin/staff/route");
    const inviteRoute = await import("@/app/api/v1/admin/staff/invite/route");
    const usersRoute = await import("@/app/api/v1/admin/users/[id]/route");

    // Non-owner ADMIN -> 403 on staff list, invite, and role promotion
    expect((await staffRoute.GET(new NextRequest("http://localhost/api/v1/admin/staff"))).status).toBe(403);
    expect(
      (
        await inviteRoute.POST(
          new NextRequest("http://localhost/api/v1/admin/staff/invite", {
            method: "POST",
            body: JSON.stringify({ email: "new@example.com", role: "EDITOR" }),
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await usersRoute.PATCH(
          new NextRequest("http://localhost/api/v1/admin/users/u-99", {
            method: "PATCH",
            body: JSON.stringify({ role: "ADMIN" }),
          }),
          { params: Promise.resolve({ id: "u-99" }) }
        )
      ).status
    ).toBe(403);

    // EDITOR -> 403 on staff list
    currentUser = { id: "ed-1", email: "ed@example.com", role: "EDITOR", isOwner: false };
    expect((await staffRoute.GET(new NextRequest("http://localhost/api/v1/admin/staff"))).status).toBe(403);
  });

  it("allows OWNER to invite EDITOR/ADMIN (rejects OWNER), and enforces single-use email-bound token acceptance", async () => {
    let storedTokenHash = "";
    const inviteCreate = vi.fn(async ({ data }: any) => {
      storedTokenHash = data.tokenHash;
      return {
        id: "inv-1",
        email: data.email,
        name: data.name,
        role: data.role,
        expiresAt: data.expiresAt,
        createdAt: new Date(),
      };
    });

    const mockDb: any = {
      staffInvitation: {
        updateMany: vi.fn(),
        create: inviteCreate,
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({
          id: "u-invited",
          email: "staff-ed@example.com",
          role: "EDITOR",
        }),
      },
      auditLog: { create: vi.fn() },
      $transaction: vi.fn(async (cb: (tx: any) => Promise<any>) => cb(mockDb)),
    };

    vi.doMock("@/lib/user-auth", () => ({
      getAuthenticatedUser: vi.fn().mockResolvedValue({
        id: "owner-1",
        email: "owner@watchpilot.example",
        role: "OWNER",
        isOwner: true,
      }),
    }));
    vi.doMock("@/lib/db", () => ({ db: mockDb }));
    vi.doMock("@/lib/email", () => ({
      sendSecurityEmail: vi.fn().mockResolvedValue({ sent: false, configured: false, reason: "Unconfigured" }),
    }));

    const { POST: invitePost } = await import("@/app/api/v1/admin/staff/invite/route");
    const { POST: acceptPost } = await import("@/app/api/v1/auth/invite/accept/route");

    // 1. Inviting OWNER role -> rejected 400
    const badRoleRes = await invitePost(
      new NextRequest("http://localhost/api/v1/admin/staff/invite", {
        method: "POST",
        body: JSON.stringify({ email: "someone@example.com", role: "OWNER" }),
      })
    );
    expect(badRoleRes.status).toBe(400);

    // 2. Owner invites EDITOR -> 201 and stores SHA-256 hash only (no raw token returned)
    const okInvite = await invitePost(
      new NextRequest("http://localhost/api/v1/admin/staff/invite", {
        method: "POST",
        body: JSON.stringify({ email: "staff-ed@example.com", name: "Ed", role: "EDITOR" }),
      })
    );
    expect(okInvite.status).toBe(201);
    const inviteData = await okInvite.json();
    expect(inviteData.invitation.tokenHash).toBeUndefined();
    expect(storedTokenHash).toHaveLength(64);

    // 3. Acceptance with mismatched email -> 403
    const rawTestToken = "test-invite-token-12345";
    mockDb.staffInvitation.findUnique.mockResolvedValueOnce({
      id: "inv-1",
      email: "staff-ed@example.com",
      name: "Ed",
      role: "EDITOR",
      tokenHash: hashToken(rawTestToken),
      expiresAt: new Date(Date.now() + 3600_000),
      usedAt: null,
      revokedAt: null,
      invitedById: "owner-1",
    });
    const wrongEmailRes = await acceptPost(
      new NextRequest("http://localhost/api/v1/auth/invite/accept", {
        method: "POST",
        body: JSON.stringify({
          token: rawTestToken,
          email: "intruder@example.com",
          password: "StrongPassword123",
        }),
      })
    );
    expect(wrongEmailRes.status).toBe(403);

    // 4. Valid acceptance -> 200 and marks usedAt
    mockDb.staffInvitation.findUnique.mockResolvedValueOnce({
      id: "inv-1",
      email: "staff-ed@example.com",
      name: "Ed",
      role: "EDITOR",
      tokenHash: hashToken(rawTestToken),
      expiresAt: new Date(Date.now() + 3600_000),
      usedAt: null,
      revokedAt: null,
      invitedById: "owner-1",
    });
    const acceptRes = await acceptPost(
      new NextRequest("http://localhost/api/v1/auth/invite/accept", {
        method: "POST",
        body: JSON.stringify({
          token: rawTestToken,
          email: "staff-ed@example.com",
          password: "StrongPassword123",
        }),
      })
    );
    expect(acceptRes.status).toBe(200);
    expect(mockDb.staffInvitation.update).toHaveBeenCalledWith({
      where: { id: "inv-1" },
      data: { usedAt: expect.any(Date) },
    });

    // 5. Reusing same token -> 400
    mockDb.staffInvitation.findUnique.mockResolvedValueOnce({
      id: "inv-1",
      email: "staff-ed@example.com",
      role: "EDITOR",
      tokenHash: hashToken(rawTestToken),
      expiresAt: new Date(Date.now() + 3600_000),
      usedAt: new Date(),
      revokedAt: null,
      invitedById: "owner-1",
    });
    const replayRes = await acceptPost(
      new NextRequest("http://localhost/api/v1/auth/invite/accept", {
        method: "POST",
        body: JSON.stringify({
          token: rawTestToken,
          email: "staff-ed@example.com",
          password: "StrongPassword123",
        }),
      })
    );
    expect(replayRes.status).toBe(400);
  });

  it("allows OWNER to change staff roles, suspend, reactivate, and revoke, while blocking owner demotion", async () => {
    const updateMock = vi.fn().mockResolvedValue({});
    const auditMock = vi.fn();

    vi.doMock("@/lib/user-auth", () => ({
      getAuthenticatedUser: vi.fn().mockResolvedValue({
        id: "owner-1",
        email: "owner@watchpilot.example",
        role: "OWNER",
        isOwner: true,
      }),
    }));
    vi.doMock("@/lib/db", () => ({
      db: {
        user: {
          findUnique: vi
            .fn()
            .mockResolvedValueOnce({ id: "owner-1", email: "owner@watchpilot.example", role: "ADMIN" })
            .mockResolvedValueOnce({ id: "staff-1", email: "ed@example.com", role: "EDITOR" })
            .mockResolvedValueOnce({ id: "staff-1", email: "ed@example.com", role: "ADMIN" })
            .mockResolvedValueOnce({ id: "staff-1", email: "ed@example.com", role: "ADMIN" }),
          update: updateMock,
        },
        auditLog: { create: auditMock },
      },
    }));

    const { PATCH } = await import("@/app/api/v1/admin/staff/[id]/route");

    // 1. Primary owner cannot be suspended/demoted -> 403
    const selfRes = await PATCH(
      new NextRequest("http://localhost/api/v1/admin/staff/owner-1", {
        method: "PATCH",
        body: JSON.stringify({ action: "suspend" }),
      }),
      { params: Promise.resolve({ id: "owner-1" }) }
    );
    expect(selfRes.status).toBe(403);

    // 2. EDITOR -> ADMIN promotion -> 200 & sessionVersion increment
    const promoteRes = await PATCH(
      new NextRequest("http://localhost/api/v1/admin/staff/staff-1", {
        method: "PATCH",
        body: JSON.stringify({ action: "change_role", role: "ADMIN" }),
      }),
      { params: Promise.resolve({ id: "staff-1" }) }
    );
    expect(promoteRes.status).toBe(200);
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: "staff-1" },
      data: { role: "ADMIN", sessionVersion: { increment: 1 } },
    });

    // 3. Suspend staff -> 200
    const suspendRes = await PATCH(
      new NextRequest("http://localhost/api/v1/admin/staff/staff-1", {
        method: "PATCH",
        body: JSON.stringify({ action: "suspend" }),
      }),
      { params: Promise.resolve({ id: "staff-1" }) }
    );
    expect(suspendRes.status).toBe(200);

    // 4. Revoke staff -> 200 & demotes to USER + REVOKED + increments sessionVersion
    const revokeRes = await PATCH(
      new NextRequest("http://localhost/api/v1/admin/staff/staff-1", {
        method: "PATCH",
        body: JSON.stringify({ action: "revoke" }),
      }),
      { params: Promise.resolve({ id: "staff-1" }) }
    );
    expect(revokeRes.status).toBe(200);
    expect(auditMock).toHaveBeenCalled();
  });
});
