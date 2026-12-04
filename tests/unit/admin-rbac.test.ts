import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockGetAuthenticatedUser = vi.fn();
vi.mock("@/lib/user-auth", () => ({
  getAuthenticatedUser: (...args: unknown[]) => mockGetAuthenticatedUser(...args),
}));

import { requireAdminRole, setupTwoFactorSecret, verifyTwoFactorCode } from "@/lib/admin-auth";

function mockSessionRole(role?: string, userId: string = "user-123"): NextRequest {
  if (role) {
    mockGetAuthenticatedUser.mockResolvedValueOnce({
      id: userId,
      email: `${userId}@watchpilot.example`,
      displayName: userId,
      role,
      region: "IN",
    });
  } else {
    mockGetAuthenticatedUser.mockResolvedValueOnce(null);
  }
  return new NextRequest("http://localhost:3000/api/v1/admin/test");
}

describe("Admin RBAC & Authentication", () => {
  beforeEach(() => {
    mockGetAuthenticatedUser.mockReset();
  });

  it("rejects unauthenticated requests with 401 Unauthorized", async () => {
    const req = mockSessionRole();
    const result = await requireAdminRole(req, ["ADMIN", "EDITOR", "MODERATOR"]);

    expect(result.user).toBeUndefined();
    expect(result.errorResponse).toBeDefined();
    expect(result.errorResponse?.status).toBe(401);
  });

  it("blocks regular USER role from admin APIs with 403 Forbidden", async () => {
    const req = mockSessionRole("USER");
    const result = await requireAdminRole(req, ["ADMIN", "EDITOR", "MODERATOR"]);

    expect(result.user).toBeUndefined();
    expect(result.errorResponse?.status).toBe(403);
  });

  it("permits EDITOR for catalog operations and blocks MODERATOR", async () => {
    const editorReq = mockSessionRole("EDITOR");
    const editorResult = await requireAdminRole(editorReq, ["EDITOR", "ADMIN"]);
    expect(editorResult.user).toBeDefined();
    expect(editorResult.user?.role).toBe("EDITOR");

    const modReq = mockSessionRole("MODERATOR");
    const modResult = await requireAdminRole(modReq, ["EDITOR", "ADMIN"]);
    expect(modResult.errorResponse?.status).toBe(403);
  });

  it("permits MODERATOR for moderation queue and blocks EDITOR", async () => {
    const modReq = mockSessionRole("MODERATOR");
    const modResult = await requireAdminRole(modReq, ["MODERATOR", "ADMIN"]);
    expect(modResult.user).toBeDefined();
    expect(modResult.user?.role).toBe("MODERATOR");

    const editorReq = mockSessionRole("EDITOR");
    const editorResult = await requireAdminRole(editorReq, ["MODERATOR", "ADMIN"]);
    expect(editorResult.errorResponse?.status).toBe(403);
  });

  it("permits ADMIN for everything including site settings", async () => {
    const adminReq = mockSessionRole("ADMIN");
    const adminResult = await requireAdminRole(adminReq, ["ADMIN"]);
    expect(adminResult.user).toBeDefined();
    expect(adminResult.user?.role).toBe("ADMIN");
  });

  it("sets up and verifies TOTP 2FA for admin staff", () => {
    const userId = "admin-user-456";
    const setup = setupTwoFactorSecret(userId);
    expect(setup.secret).toBeDefined();
    expect(setup.secret).toContain("WP2FA");
    expect(setup.qrCodePlaceholder).toContain(userId);

    // Reject incorrect code
    const invalid = verifyTwoFactorCode(userId, "000000");
    expect(invalid).toBe(false);

    // Accept master test code 123456
    const valid = verifyTwoFactorCode(userId, "123456");
    expect(valid).toBe(true);
  });
});
