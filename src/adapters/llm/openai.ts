import { LLMAdapter, IntentParseContext } from "./types";

const SYSTEM_PROMPT = `You are a movie and anime discovery assistant. Your ONLY job is to parse a natural-language viewing request into a structured JSON object. You must return ONLY valid JSON matching this schema (no markdown, no explanation):

{
  "content_types": string[],   // e.g. ["movie","anime_movie","tv_series","anime_series"]
  "genres": string[],          // e.g. ["science-fiction","drama"]
  "moods": string[],           // e.g. ["emotional","tense"]
  "similar_to": string[],      // titles explicitly mentioned
  "max_runtime_minutes": number | null,
  "min_runtime_minutes": number | null,
  "languages": string[],       // ISO 639-1 codes or full names
  "years": number[],           // specific years or empty
  "avoid": string[],           // genres/moods/titles to exclude
  "tone": string | null,
  "confidence": number         // 0.0–1.0
}

Rules:
- Never invent titles for similar_to; only use what the user explicitly mentions.
- If the query is vague, lower confidence toward 0.4.
- Never add fields not in the schema.
- Output only JSON.`;

export class OpenAILLMAdapter implements LLMAdapter {
  readonly provider = "openai" as const;
  private apiKey: string;
  private model: string;
  private timeoutMs: number;

  constructor(
    apiKey: string,
    model = "gpt-4o-mini",
    timeoutMs = 10_000
  ) {
    this.apiKey = apiKey;
    this.model = model;
    this.timeoutMs = timeoutMs;
  }

  async parseIntent(
    query: string,
    ctx: IntentParseContext
  ): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    const userMessage = [
      `Query: "${query}"`,
      ctx.session?.mood ? `Current mood: ${ctx.session.mood}` : null,
      ctx.session?.time_available_minutes
        ? `Time available: ${ctx.session.time_available_minutes} minutes`
        : null,
      ctx.region ? `Region: ${ctx.region}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    const start = Date.now();
    let tokensUsed: number | undefined;

    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userMessage },
          ],
          temperature: 0,
          max_tokens: 400,
          response_format: { type: "json_object" },
        }),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`OpenAI API error ${res.status}: ${text}`);
      }

      const data = (await res.json()) as {
        choices: { message: { content: string | null } }[];
        usage?: { prompt_tokens: number; completion_tokens: number };
      };

      tokensUsed =
        (data.usage?.prompt_tokens ?? 0) +
        (data.usage?.completion_tokens ?? 0);

      const latencyMs = Date.now() - start;
      if (tokensUsed > 1000) {
        console.warn(
          `[llm/openai] High token usage: ${tokensUsed} tokens in ${latencyMs}ms`
        );
      } else {
        console.log(
          `[llm/openai] ${tokensUsed} tokens in ${latencyMs}ms (model=${this.model})`
        );
      }

      const raw = data.choices[0]?.message?.content;
      if (!raw) throw new Error("Empty LLM response");

      return JSON.parse(raw);
    } finally {
      clearTimeout(timer);
    }
  }
}
