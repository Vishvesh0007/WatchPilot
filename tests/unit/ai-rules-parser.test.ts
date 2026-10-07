import { describe, it, expect } from "vitest";
import { rulesBasedParse } from "@/modules/ai/rules-parser";

describe("AI Rules-Based Parser (Fallback & Offline)", () => {
  it("extracts genre and mood from natural language", () => {
    const query = "I want a funny anime movie with comedy and lighthearted vibe";
    const intent = rulesBasedParse(query);

    expect(intent.content_types).toContain("anime_movie");
    expect(intent.genres).toContain("comedy");
    expect(intent.moods).toContain("funny");
    expect(intent.moods).toContain("light");
    expect(intent.confidence).toBeGreaterThan(0.4);
  });

  it("extracts runtime constraints accurately", () => {
    const under90 = rulesBasedParse("show me something under 90 min");
    expect(under90.max_runtime_minutes).toBe(90);

    const under2Hours = rulesBasedParse("a movie under 2 hours");
    expect(under2Hours.max_runtime_minutes).toBe(120);

    const atLeast100 = rulesBasedParse("an epic thriller at least 100 min");
    expect(atLeast100.min_runtime_minutes).toBe(100);
    expect(atLeast100.genres).toContain("thriller");
  });

  it("extracts year constraints", () => {
    const query = "a classic anime from 1997 or 2001";
    const intent = rulesBasedParse(query);

    expect(intent.years).toContain(1997);
    expect(intent.years).toContain(2001);
  });

  it("extracts avoid keywords", () => {
    const query = "give me a drama without horror and avoid romance";
    const intent = rulesBasedParse(query);

    expect(intent.genres).toContain("drama");
    expect(intent.avoid.some((a) => a.includes("horror"))).toBe(true);
    expect(intent.avoid.some((a) => a.includes("romance"))).toBe(true);
  });

  it("respects session context", () => {
    const query = "recommend something good";
    const intent = rulesBasedParse(query, {
      session: {
        mood: "tense",
        time_available_minutes: 60,
      },
    });

    expect(intent.moods).toContain("tense");
    expect(intent.max_runtime_minutes).toBe(60);
  });

  it("defaults to movie content type when none detected", () => {
    const query = "something interesting";
    const intent = rulesBasedParse(query);
    expect(intent.content_types).toEqual(["movie"]);
  });
});
