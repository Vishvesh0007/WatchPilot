import { LLMAdapter } from "./types";
import { OpenAILLMAdapter } from "./openai";
import { NoopLLMAdapter } from "./noop";

function createAdapter(): LLMAdapter {
  const provider = process.env.LLM_PROVIDER ?? "noop";

  if (provider === "openai") {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      console.warn(
        "[llm] LLM_PROVIDER=openai but OPENAI_API_KEY is not set — falling back to noop"
      );
      return new NoopLLMAdapter();
    }
    const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
    const timeoutMs = parseInt(process.env.LLM_TIMEOUT_MS ?? "10000", 10);
    console.log(`[llm] Using OpenAI adapter (model=${model})`);
    return new OpenAILLMAdapter(apiKey, model, timeoutMs);
  }

  // Default: noop / rules-based
  console.log("[llm] Using noop (rules-based) adapter");
  return new NoopLLMAdapter();
}

/** Singleton LLM adapter chosen via LLM_PROVIDER env var */
export const llmAdapter: LLMAdapter = createAdapter();

export type { LLMAdapter, IntentParseContext, IntentParseResult } from "./types";
