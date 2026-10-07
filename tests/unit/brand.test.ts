import { describe, it, expect } from "vitest";
import { brand } from "@/config/brand";

describe("Brand Configuration", () => {
  it("defines required non-empty brand strings", () => {
    expect(brand.name).toBe("WatchPilot");
    expect(brand.tagline).toBeDefined();
    expect(brand.contactEmail).toContain("@");
    expect(brand.takedownEmail).toContain("@");
  });

  it("contains required legal attribution notices", () => {
    expect(brand.attribution.notice).toBeDefined();
    expect(brand.attribution.notice).toContain("discovery platform");
    expect(brand.attribution.metadataNotice).toBeDefined();
  });

  it("exposes essential navigational links", () => {
    expect(brand.links.terms).toBe("/terms");
    expect(brand.links.privacy).toBe("/privacy");
    expect(brand.links.takedown).toBe("/takedown");
  });
});
