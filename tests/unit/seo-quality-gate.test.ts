import { describe, it, expect } from "vitest";
import { checkQualityGate, MIN_QUALITY_GATE_TITLES, MIN_QUALITY_GATE_INTRO_LENGTH } from "@/lib/seo";

describe("Thin-Content Quality Gate Validator", () => {
  it("rejects pages with fewer than 8 titles", () => {
    const res = checkQualityGate({
      itemCount: 7,
      intro: "This is a detailed editorial overview providing deep background context on this genre or collection.",
    });

    expect(res.isIndexable).toBe(false);
    expect(res.reason).toContain(`minimum required: ${MIN_QUALITY_GATE_TITLES}`);
  });

  it("rejects pages with thin or missing editorial intro", () => {
    const res1 = checkQualityGate({
      itemCount: 10,
      intro: "Too short intro.",
    });
    expect(res1.isIndexable).toBe(false);
    expect(res1.reason).toContain(`minimum required: ${MIN_QUALITY_GATE_INTRO_LENGTH}`);

    const res2 = checkQualityGate({
      itemCount: 10,
      intro: null,
    });
    expect(res2.isIndexable).toBe(false);
  });

  it("rejects generic boilerplate intros", () => {
    const res = checkQualityGate({
      itemCount: 12,
      intro: "Showing titles matching the cyberpunk genre in our catalog right now for your evening.",
    });

    expect(res.isIndexable).toBe(false);
    expect(res.reason).toContain("generic boilerplate");
  });

  it("passes pages with at least 8 titles and a rich unique editorial intro", () => {
    const res = checkQualityGate({
      itemCount: 9,
      intro: "Explore timeless animated masterpieces that revolutionized storytelling and pushed hand-drawn artistry to unprecedented emotional heights.",
    });

    expect(res.isIndexable).toBe(true);
    expect(res.reason).toBeUndefined();
  });
});
