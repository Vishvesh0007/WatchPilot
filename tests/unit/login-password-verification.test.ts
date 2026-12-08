import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("Login & Password Verification Diagnostics", () => {
  const originalOwnerEmail = process.env.WATCHPILOT_OWNER_EMAIL;

  beforeEach(() => {
    vi.resetModules();
    vi.doMock("next-auth", () => ({
      default: vi.fn(() => ({ handlers: {}, signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn() })),
    }));
    vi.doMock("next-auth/providers/credentials", () => ({
      default: vi.fn((cfg) => cfg),
    }));
  });

  afterEach(() => {
    if (originalOwnerEmail === undefined) {
      delete process.env.WATCHPILOT_OWNER_EMAIL;
    } else {
      process.env.WATCHPILOT_OWNER_EMAIL = originalOwnerEmail;
    }
    vi.restoreAllMocks();
    vi.doUnmock("@/lib/db");
    vi.doUnmock("@/lib/rate-limit");
    vi.doUnmock("@/lib/audit");
  });

  it("hashPassword -> verifyPassword returns true for the same password and false for wrong password", async () => {
    const hash = await hashPassword("CorrectHorse!99");
    expect(await verifyPassword("CorrectHorse!99", hash)).toBe(true);
    expect(await verifyPassword("WrongHorse!99", hash)).toBe(false);
    expect(await verifyPassword(" CorrectHorse!99 ", hash)).toBe(false);
  });

  it("password reset hash -> credentials login verification succeeds even with Auth.js extra fields", async () => {
    const resetHash = await hashPassword("ResetPass!2026");

    vi.doMock("@/lib/rate-limit", () => ({
      rateLimit: vi.fn().mockResolvedValue({ success: true, limit: 8, remaining: 7, reset: 0 }),
    }));
    vi.doMock("@/lib/audit", () => ({
      logAuditAction: vi.fn().mockResolvedValue(undefined),
    }));
    vi.doMock("@/lib/db", () => ({
      db: {
        user: {
          findUnique: vi.fn().mockResolvedValue({
            id: "owner-1",
            email: "owner@watchpilot.example",
            displayName: "Primary Owner",
            passwordHash: resetHash,
            role: "ADMIN",
            status: "ACTIVE",
            sessionVersion: 3,
            region: "IN",
          }),
          update: vi.fn().mockResolvedValue({}),
        },
      },
    }));

    process.env.WATCHPILOT_OWNER_EMAIL = "owner@watchpilot.example";
    const { authorizeCredentials } = await import("@/lib/auth");

    // Auth.js v5 passes csrfToken, callbackUrl, redirect, etc. alongside email & password
    const user = await authorizeCredentials({
      email: "Owner@WatchPilot.Example",
      password: "ResetPass!2026",
      csrfToken: "csrf-token-value",
      callbackUrl: "/",
      redirect: "false",
      json: "true",
    });

    expect(user).toEqual({
      id: "owner-1",
      email: "owner@watchpilot.example",
      name: "Primary Owner",
      role: "OWNER",
      sessionVersion: 3,
      region: "IN",
    });
  });

  it("rejects incorrect password, suspended account, and missing passwordHash safely", async () => {
    const validHash = await hashPassword("ValidPass!2026");

    const findUnique = vi.fn();
    vi.doMock("@/lib/rate-limit", () => ({
      rateLimit: vi.fn().mockResolvedValue({ success: true, limit: 8, remaining: 7, reset: 0 }),
    }));
    vi.doMock("@/lib/audit", () => ({
      logAuditAction: vi.fn().mockResolvedValue(undefined),
    }));
    vi.doMock("@/lib/db", () => ({
      db: {
        user: {
          findUnique,
          update: vi.fn().mockResolvedValue({}),
        },
      },
    }));

    const { authorizeCredentials } = await import("@/lib/auth");

    // 1. Incorrect password
    findUnique.mockResolvedValueOnce({
      id: "u1",
      email: "user@example.com",
      displayName: "User",
      passwordHash: validHash,
      role: "USER",
      status: "ACTIVE",
      sessionVersion: 1,
      region: "IN",
    });
    expect(
      await authorizeCredentials({ email: "user@example.com", password: "WrongPassword!" })
    ).toBeNull();

    // 2. Suspended account
    findUnique.mockResolvedValueOnce({
      id: "u2",
      email: "suspended@example.com",
      displayName: "Suspended",
      passwordHash: validHash,
      role: "USER",
      status: "SUSPENDED",
      sessionVersion: 1,
      region: "IN",
    });
    expect(
      await authorizeCredentials({ email: "suspended@example.com", password: "ValidPass!2026" })
    ).toBeNull();

    // 3. Missing password hash
    findUnique.mockResolvedValueOnce({
      id: "u3",
      email: "nopass@example.com",
      displayName: "NoPass",
      passwordHash: null,
      role: "USER",
      status: "ACTIVE",
      sessionVersion: 1,
      region: "IN",
    });
    expect(
      await authorizeCredentials({ email: "nopass@example.com", password: "ValidPass!2026" })
    ).toBeNull();
  });

  it("retains ADMIN dbRole while resolving OWNER when WATCHPILOT_OWNER_EMAIL matches", async () => {
    const validHash = await hashPassword("OwnerSecret!2026");

    vi.doMock("@/lib/rate-limit", () => ({
      rateLimit: vi.fn().mockResolvedValue({ success: true, limit: 8, remaining: 7, reset: 0 }),
    }));
    vi.doMock("@/lib/audit", () => ({
      logAuditAction: vi.fn().mockResolvedValue(undefined),
    }));
    vi.doMock("@/lib/db", () => ({
      db: {
        user: {
          findUnique: vi.fn().mockResolvedValue({
            id: "admin-owner-1",
            email: "admin-owner@watchpilot.example",
            displayName: "Owner",
            passwordHash: validHash,
            role: "ADMIN",
            status: "ACTIVE",
            sessionVersion: 3,
            region: "IN",
          }),
          update: vi.fn().mockResolvedValue({}),
        },
      },
    }));

    process.env.WATCHPILOT_OWNER_EMAIL = "  ADMIN-OWNER@watchpilot.example ";
    const { authorizeCredentials } = await import("@/lib/auth");

    const result = await authorizeCredentials({
      email: "admin-owner@watchpilot.example",
      password: "OwnerSecret!2026",
    });

    expect(result?.role).toBe("OWNER");
    expect(result?.sessionVersion).toBe(3);
  });
});
