import { describe, it, expect, vi } from "vitest";
import { parseIntent } from "@/modules/ai/intent-parser";
import { generateExplanation } from "@/modules/ai/explainer";
import { applyMemory, MemoryFact } from "@/modules/ai/memory-integrator";
import { emptyIntent } from "@/modules/ai/intent-schema";
import { llmAdapter } from "@/adapters/llm";

describe("AI Fallback, Safety, & Explanations", () => {
  it("falls back cleanly to rules parser when LLM throws an error or times out", async () => {
    const parseSpy = vi
      .spyOn(llmAdapter, "parseIntent")
      .mockRejectedValueOnce(new Error("OpenAI API timeout"))
      .mockRejectedValueOnce(new Error("OpenAI retry failed"));

    const result = await parseIntent("I want an emotional anime movie under 120m");

    expect(result.usedAI).toBe(false);
    expect(result.intent.moods).toContain("emotional");
    expect(result.intent.max_runtime_minutes).toBe(120);

    parseSpy.mockRestore();
  });

  it("falls back to rules parser when LLM output violates the Zod schema", async () => {
    const parseSpy = vi
      .spyOn(llmAdapter, "parseIntent")
      .mockResolvedValue({
        // Malformed: confidence out of bounds and missing required arrays
        confidence: 99.9,
        unsupported: "junk",
      });

    const result = await parseIntent("a funny comedy");

    expect(result.usedAI).toBe(false);
    expect(result.intent.genres).toContain("comedy");

    parseSpy.mockRestore();
  });

  it("never includes hidden reasoning, internal weights, or raw variables in explanations", () => {
    const media = {
      id: "spirited-away",
      type: "ANIME_MOVIE" as const,
      title: "Spirited Away",
      originalTitle: "千と千尋の神隠し",
      synopsis: "...",
      releaseDate: new Date("2001-07-20T00:00:00.000Z"),
      runtimeMinutes: 125,
      originCountry: "JP",
      rating: 8.6,
      ratingCount: 1400,
      popularity: 95.0,
      posterUrl: "/posters/spirited.webp",
      backdropUrl: null,
      genres: ["Animation", "Fantasy"],
      moods: ["Emotional"],
      languages: ["ja"],
      availability: [],
    };


    const intent = {
      ...emptyIntent(),
      moods: ["emotional"],
      genres: ["fantasy"],
      max_runtime_minutes: 150,
    };

    const explanation = generateExplanation(media, intent, ["mood match", "runtime fit"]);

    // Must be natural English
    expect(explanation).toContain("matches your request");
    // Must NOT contain internal terms
    expect(explanation).not.toContain("fitScore");
    expect(explanation).not.toContain("delta");
    expect(explanation).not.toContain("weights");
    expect(explanation).not.toContain("weights.moodMatch");
    expect(explanation.length).toBeLessThan(300);
  });

  it("applies memory without overriding explicit intent constraints", () => {
    const initialIntent = {
      ...emptyIntent(),
      genres: ["action"], // Explicit user choice
    };

    const memories: MemoryFact[] = [
      {
        key: "preferred_genres",
        value: ["romance", "drama"],
        source: "BEHAVIORAL",
        confidence: 0.9,
      },
      {
        key: "disliked_genres",
        value: ["horror"],
        source: "EXPLICIT",
        confidence: 1.0,
      },
    ];

    const augmented = applyMemory(initialIntent, memories);

    // Explicit action genre remains untouched
    expect(augmented.genres).toEqual(["action"]);
    // Disliked genre is added to avoid
    expect(augmented.avoid).toContain("horror");
  });

  it("applies memory preferred genres when user intent does not specify one", () => {
    const initialIntent = emptyIntent();

    const memories: MemoryFact[] = [
      {
        key: "preferred_genres",
        value: ["fantasy", "adventure"],
        source: "EXPLICIT",
        confidence: 0.95,
      },
    ];

    const augmented = applyMemory(initialIntent, memories);
    expect(augmented.genres).toContain("fantasy");
  });

  it("decays aged behavioral memory confidence", () => {
    const initialIntent = emptyIntent();

    // 120 days old behavioral memory: should decay significantly below threshold (half-life: 30d)
    const oldMemory: MemoryFact = {
      key: "preferred_genres",
      value: ["comedy"],
      source: "BEHAVIORAL",
      confidence: 0.4,
      createdAt: new Date(Date.now() - 120 * 24 * 60 * 60 * 1000),
    };

    const augmented = applyMemory(initialIntent, [oldMemory]);
    // Since effectiveConfidence < 0.3, it should be ignored
    expect(augmented.genres).not.toContain("comedy");
  });
});
