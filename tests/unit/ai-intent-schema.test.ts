import { describe, it, expect } from "vitest";
import {
  MovieDiscoveryIntentSchema,
  validateIntent,
  emptyIntent,
} from "@/modules/ai/intent-schema";

describe("AI Intent Schema (Zod)", () => {
  it("validates a compliant movie discovery intent", () => {
    const valid = {
      content_types: ["movie"],
      genres: ["sci-fi", "drama"],
      moods: ["mind-bending", "emotional"],
      similar_to: ["Interstellar"],
      max_runtime_minutes: 150,
      min_runtime_minutes: 90,
      languages: ["en"],
      years: [2014],
      avoid: ["horror"],
      tone: "serious",
      confidence: 0.85,
    };

    const result = validateIntent(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.genres).toEqual(["sci-fi", "drama"]);
      expect(result.data.confidence).toBe(0.85);
    }
  });

  it("strictly rejects additional / unrecognized properties", () => {
    const withExtra = {
      ...emptyIntent(),
      unauthorized_field: "malicious_injection",
    };

    const result = validateIntent(withExtra);
    expect(result.success).toBe(false);
  });

  it("rejects confidence scores outside [0, 1]", () => {
    const tooHigh = {
      ...emptyIntent(),
      confidence: 1.5,
    };
    expect(validateIntent(tooHigh).success).toBe(false);

    const tooLow = {
      ...emptyIntent(),
      confidence: -0.1,
    };
    expect(validateIntent(tooLow).success).toBe(false);
  });

  it("rejects invalid runtime values (e.g. 0 or negative)", () => {
    const zeroRuntime = {
      ...emptyIntent(),
      max_runtime_minutes: 0,
    };
    expect(validateIntent(zeroRuntime).success).toBe(false);

    const negativeRuntime = {
      ...emptyIntent(),
      min_runtime_minutes: -10,
    };
    expect(validateIntent(negativeRuntime).success).toBe(false);
  });

  it("produces a valid baseline from emptyIntent()", () => {
    const baseline = emptyIntent();
    const result = validateIntent(baseline);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.confidence).toBe(0.3);
      expect(result.data.max_runtime_minutes).toBeNull();
    }
  });
});
