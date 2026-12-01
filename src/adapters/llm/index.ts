import { LLMAdapter } from "./types";
import { OpenAILLMAdapter } from "./openai";
import { GeminiLLMAdapter } from "./gemini";
import { NoopLLMAdapter } from "./noop";

function createAdapter(): LLMAdapter {
  const provider = process.env.LLM_PROVIDER?.toLowerCase();
  const llmApiKey = process.env.LLM_API_KEY;
  const geminiApiKey = process.env.GEMINI_API_KEY ?? llmApiKey;
  const openAIApiKey = process.env.OPENAI_API_KEY ?? llmApiKey;
  const llmModel = process.env.LLM_MODEL;
  const timeoutMs = parseInt(process.env.LLM_TIMEOUT_MS ?? "10000", 10);

  const wantsGemini =
    provider === "gemini" ||
    (!provider &&
      Boolean(geminiApiKey) &&
      (!llmModel || llmModel.toLowerCase().startsWith("gemini")));

  if (wantsGemini) {
    if (!geminiApiKey) {
      console.warn(
        "[llm] LLM_PROVIDER=gemini but LLM_API_KEY/GEMINI_API_KEY is not set — falling back to noop"
      );
      return new NoopLLMAdapter();
    }
    const model = llmModel ?? process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
    console.log(`[llm] Using Gemini adapter (model=${model})`);
    return new GeminiLLMAdapter(geminiApiKey, model, timeoutMs);
  }

  if (provider === "openai") {
    if (!openAIApiKey) {
      console.warn(
        "[llm] LLM_PROVIDER=openai but OPENAI_API_KEY/LLM_API_KEY is not set — falling back to noop"
      );
      return new NoopLLMAdapter();
    }
    const model = process.env.OPENAI_MODEL ?? llmModel ?? "gpt-4o-mini";
    console.log(`[llm] Using OpenAI adapter (model=${model})`);
    return new OpenAILLMAdapter(openAIApiKey, model, timeoutMs);
  }

  // Default: noop / rules-based
  console.log("[llm] Using noop (rules-based) adapter");
  return new NoopLLMAdapter();
}

/** Singleton LLM adapter chosen via LLM_PROVIDER env var */
export const llmAdapter: LLMAdapter = createAdapter();

export type { LLMAdapter, IntentParseContext, IntentParseResult } from "./types";
