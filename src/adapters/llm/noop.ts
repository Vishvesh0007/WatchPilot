import { LLMAdapter, IntentParseContext } from "./types";
import { rulesBasedParse } from "@/modules/ai/rules-parser";

/**
 * No-op LLM adapter that delegates entirely to the rules-based parser.
 * Used when LLM_PROVIDER=noop or as a fallback when the real provider fails.
 */
export class NoopLLMAdapter implements LLMAdapter {
  readonly provider = "noop" as const;

  async parseIntent(
    query: string,
    ctx: IntentParseContext
  ): Promise<unknown> {
    return rulesBasedParse(query, ctx);
  }
}
