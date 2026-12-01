import { LLMAdapter, IntentParseContext } from "./types";

const SYSTEM_PROMPT = `You are a movie and anime discovery assistant. Your ONLY job is to parse a natural-language viewing request into a structured JSON object. You must return ONLY valid JSON matching this schema (no markdown, no explanation):

{
  "content_types": string[],   // e.g. ["movie","anime_movie","tv_series","anime_series"]
  "genres": string[],          // e.g. ["science-fiction","drama","action","adventure","romance"]
  "moods": string[],           // e.g. ["emotional","tense","funny","dark","lighthearted"]
  "similar_to": string[],      // titles explicitly mentioned
  "max_runtime_minutes": number | null,
  "min_runtime_minutes": number | null,
  "languages": string[],       // ISO 639-1 codes or full names
  "years": number[],           // specific years or empty
  "avoid": string[],           // genres/moods/titles to exclude
  "tone": string | null,
  "confidence": number         // 0.0-1.0
}

Rules:
- Never invent titles for similar_to; only use what the user explicitly mentions.
- If the query is vague, lower confidence toward 0.4.
- Never add fields not in the schema.
- Output only JSON.`;

export class GeminiLLMAdapter implements LLMAdapter {
  private apiKey: string;
  private model: string;
  private timeoutMs: number;

  constructor(
    apiKey: string,
    model = "gemini-2.5-flash",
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

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        this.model
      )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

      const res = await fetch(url, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userMessage }],
            },
          ],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 400,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!res.ok) {
        throw new Error(`Gemini HTTP ${res.status}: ${await res.text()}`);
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!content) {
        throw new Error("Empty response from Gemini");
      }

      return JSON.parse(content);
    } finally {
      clearTimeout(timer);
    }
  }
}
