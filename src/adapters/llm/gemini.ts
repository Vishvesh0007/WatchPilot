import { LLMAdapter, IntentParseContext } from "./types";

const SYSTEM_PROMPT = `You are a movie, series, and anime discovery intent parser for WatchPilot.
Your ONLY job is to parse a user's natural-language viewing request into a structured JSON object matching this exact schema (output valid JSON only, no markdown fences, no commentary):

{
  "content_types": string[],   // allowed: "movie", "anime_movie", "tv_series", "anime_series" (leave [] unless user specifies type)
  "genres": string[],          // prefer slugs from Available Genres when provided
  "moods": string[],           // prefer slugs from Available Moods when provided
  "similar_to": string[],      // ONLY titles explicitly mentioned by the user (never invent titles)
  "max_runtime_minutes": number | null,
  "min_runtime_minutes": number | null,
  "languages": string[],          // general language preference (slugs or ISO codes, OR semantics when multiple)
  "original_languages": string[], // ONLY when user explicitly asks for original language
  "audio_languages": string[],    // ONLY when user explicitly asks for dubbed/audio language (e.g. "Hindi dubbed", "English audio")
  "subtitle_languages": string[], // ONLY when user explicitly asks for subtitles (e.g. "Spanish subtitles")
  "years": number[],              // explicit years or expanded decades/ranges (e.g. "after 2015" -> [2016..currentYear], "2000s" -> [2000..2009], "1990" -> [1990])
  "avoid": string[],              // genres, moods, or titles to exclude
  "tone": string | null,          // concise 1-3 word tone or null
  "confidence": number            // 0.0 to 1.0
}

Semantic mapping rules:
- Map feelings/situations to matching catalog moods:
  - "happy", "joyful", "good mood" -> ["happy", "feel-good"]
  - "unmotivated", "need motivation", "burnout", "inspire me" -> ["motivational", "inspirational", "uplifting"]
  - "cry", "sad", "heartbreaking", "emotional" -> ["emotional", "sad"]
  - "mind-blowing", "twists", "make me think" -> ["mind-bending", "thought-provoking", "suspenseful"]
  - "funny and relaxing", "chill", "light" -> ["funny", "lighthearted", "feel-good"]
- Language rules:
  - Map requests to Available Languages slugs/codes when provided.
  - Distinguish general language ("Hindi movie" -> languages: ["hindi"]), dubbed/audio ("Hindi dubbed anime" -> audio_languages: ["hindi"]), original ("Japanese original" -> original_languages: ["japanese"]), and subtitles ("Spanish subtitles" -> subtitle_languages: ["spanish"]).
  - Do NOT put a language into audio_languages unless the user asked for dubbed/audio.
- Time parsing:
  - "under 90 minutes" -> max_runtime_minutes: 90
  - "under 2 hours" / "less than 2 hours" -> max_runtime_minutes: 120
- Never invent movie, series, or anime titles.
- Never add keys outside the schema. Output strictly valid JSON.`;

export class GeminiLLMAdapter implements LLMAdapter {
  readonly provider = "gemini" as const;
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

    const moodCatalog =
      ctx.availableMoods && ctx.availableMoods.length > 0
        ? `Available Moods (use slugs): ${ctx.availableMoods
            .map((m) => `${m.slug} (${m.name})`)
            .join(", ")}`
        : null;

    const genreCatalog =
      ctx.availableGenres && ctx.availableGenres.length > 0
        ? `Available Genres (use slugs): ${ctx.availableGenres
            .map((g) => `${g.slug} (${g.name})`)
            .join(", ")}`
        : null;

    const languageCatalog =
      ctx.availableLanguages && ctx.availableLanguages.length > 0
        ? `Available Languages (use slugs or codes): ${ctx.availableLanguages
            .map((l) => `${l.slug}${l.code ? `/${l.code}` : ""} (${l.name})`)
            .join(", ")}`
        : null;

    const userMessage = [
      `Query: "${query}"`,
      moodCatalog,
      genreCatalog,
      languageCatalog,
      ctx.session?.mood ? `Current session mood: ${ctx.session.mood}` : null,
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
            maxOutputTokens: 512,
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

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error("Empty response from Gemini");
      }

      const cleaned = rawText
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "");

      return JSON.parse(cleaned);
    } finally {
      clearTimeout(timer);
    }
  }
}
