import { MovieDiscoveryIntent } from "@/modules/ai/intent-schema";

export interface TaxonomyHint {
  slug: string;
  name: string;
  code?: string | null;
}

export interface IntentParseContext {
  /** Session-scoped constraints (e.g. mood, time available) */
  session?: {
    mood?: string | null;
    time_available_minutes?: number | null;
  };
  /** ISO region code, e.g. "IN" */
  region?: string;
  /** Decayed, merged memory facts already applied */
  memoryHints?: Record<string, unknown>;
  /** Real catalog moods available in PostgreSQL */
  availableMoods?: TaxonomyHint[];
  /** Real catalog genres available in PostgreSQL */
  availableGenres?: TaxonomyHint[];
  /** Real catalog languages available in PostgreSQL */
  availableLanguages?: TaxonomyHint[];
}

export interface IntentParseResult {
  intent: MovieDiscoveryIntent;
  /** True when the LLM produced and validated output; false if rules-based fallback was used */
  usedAI: boolean;
  /** Elapsed milliseconds */
  latencyMs: number;
  /** Estimated prompt + completion token count (undefined for rules fallback) */
  tokensUsed?: number;
}

/**
 * Every LLM provider must implement this interface.
 * The method must resolve with a raw JSON object that will be Zod-validated
 * by the caller. On failure (timeout, API error, invalid JSON) it should reject.
 */
export interface LLMAdapter {
  readonly provider?: "gemini" | "openai" | "noop";
  parseIntent(
    query: string,
    ctx: IntentParseContext
  ): Promise<unknown>;
}
