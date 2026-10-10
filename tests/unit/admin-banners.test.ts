import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn().mockResolvedValue(null),
}));

import { NextRequest } from "next/server";
import { POST, GET } from "@/app/api/v1/admin/banners/route";

function createBannerRequest(body: any, role: string = "EDITOR"): NextRequest {
  const headers = new Headers();
  headers.set("x-user-id", "staff-editor");
  headers.set("x-user-role", role);
  headers.set("Content-Type", "application/json");

  return new NextRequest("http://localhost:3000/api/v1/admin/banners", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("Admin Banners & Editorial Promotions", () => {
  it("creates a lawful promo banner with automatic rel='noopener noreferrer sponsored'", async () => {
    const payload = {
      title: "Crunchyroll Anime Awards 2026",
      slot: "HOME_BANNER",
      linkUrl: "https://www.crunchyroll.com/anime-awards",
      assetUrl: "https://images.unsplash.com/photo-1578632767115-351597cf2477",
      altText: "Official Crunchyroll Anime Awards announcement graphic",
    };

    const req = createBannerRequest(payload);
    const res = await POST(req);
    expect(res.status).toBe(201);

    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.banner.rel).toBe("noopener noreferrer sponsored");
    expect(json.banner.asset.alt).toBe(payload.altText);
  });

  it("strictly rejects banners pointing to blocked domains", async () => {
    const payload = {
      title: "Suspicious Download Site",
      slot: "RAIL_SLOT",
      linkUrl: "https://thepiratebay.org/promoted",
      assetUrl: "https://images.unsplash.com/photo-1578632767115-351597cf2477",
      altText: "Pirate site banner",
    };

    const req = createBannerRequest(payload);
    const res = await POST(req);
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.error.code).toBe("BLOCKED_DOMAIN");
  });

  it("strictly rejects banner URLs with torrent or download keywords", async () => {
    const payload = {
      title: "Direct Download Link Promo",
      slot: "HOME_BANNER",
      linkUrl: "https://cdn.provider.example/direct-download/full-movie.mp4",
      assetUrl: "https://images.unsplash.com/photo-1578632767115-351597cf2477",
      altText: "Prohibited download promo",
    };

    const req = createBannerRequest(payload);
    const res = await POST(req);
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.error.code).toBe("PROHIBITED_LINK");
  });

  it("rejects banner creation if mandatory alt text is missing", async () => {
    const payload = {
      title: "Missing Alt Text",
      slot: "HOME_BANNER",
      linkUrl: "https://www.netflix.com/browse",
      assetUrl: "https://images.unsplash.com/photo-1578632767115-351597cf2477",
      altText: "",
    };

    const req = createBannerRequest(payload);
    const res = await POST(req);
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.error.code).toBe("VALIDATION_FAILED");
  });
});
