import { llmAdapter } from "@/adapters/llm";
import { IntentParseContext } from "@/adapters/llm/types";
import {
  MovieDiscoveryIntent,
  validateIntent,
} from "./intent-schema";
import { rulesBasedParse } from "./rules-parser";

/**
 * Parse a natural-language query into a validated MovieDiscoveryIntent.
 *
 * Flow:
 * 1. Call LLM adapter (OpenAI or noop depending on env)
 * 2. Zod-validate result
 * 3. On failure: retry once
 * 4. On second failure: fall back to rules-based parser
 *
 * Returns `{ intent, usedAI, latencyMs, tokensUsed? }`
 */
export async function parseIntent(
  query: string,
  ctx: IntentParseContext = {}
): Promise<{
  intent: MovieDiscoveryIntent;
  usedAI: boolean;
  latencyMs: number;
  tokensUsed?: number;
}> {
  const start = Date.now();

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await llmAdapter.parseIntent(query, ctx);
      const result = validateIntent(raw);

      if (result.success) {
        const provider =
          llmAdapter.provider ??
          (process.env.LLM_PROVIDER === "openai"
            ? "openai"
            : process.env.LLM_PROVIDER === "gemini"
              ? "gemini"
              : "noop");

        return {
          intent: result.data,
          usedAI: provider === "gemini" || provider === "openai",
          latencyMs: Date.now() - start,
        };
      }

      console.warn(
        `[ai/intent-parser] Attempt ${attempt + 1} validation failed:`,
        result.error.flatten()
      );
    } catch (err) {
      console.warn(`[ai/intent-parser] Attempt ${attempt + 1} error:`, err);
    }
  }

  // Rules-based fallback
  console.log("[ai/intent-parser] Falling back to rules-based parser");
  const fallback = rulesBasedParse(query, ctx);
  return {
    intent: fallback,
    usedAI: false,
    latencyMs: Date.now() - start,
  };
}
