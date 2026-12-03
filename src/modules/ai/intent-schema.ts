import { z } from "zod";

/**
 * Zod schema mirroring schemas/movie-discovery-intent.schema.json.
 * This is the single source of truth for runtime validation.
 */
export const MovieDiscoveryIntentSchema = z
  .object({
    content_types: z.array(z.string()),
    genres: z.array(z.string()),
    moods: z.array(z.string()),
    similar_to: z.array(z.string()),
    max_runtime_minutes: z.union([z.number().int().min(1), z.null()]).optional(),
    min_runtime_minutes: z.union([z.number().int().min(1), z.null()]).optional(),
    languages: z.array(z.string()).optional().default([]),
    original_languages: z.array(z.string()).optional().default([]),
    audio_languages: z.array(z.string()).optional().default([]),
    subtitle_languages: z.array(z.string()).optional().default([]),
    years: z.array(z.number().int()).optional().default([]),
    avoid: z.array(z.string()),
    tone: z.union([z.string(), z.null()]).optional(),
    confidence: z.number().min(0).max(1),
  })
  .strict(); // rejects additionalProperties

export type MovieDiscoveryIntent = z.infer<typeof MovieDiscoveryIntentSchema>;

export function validateIntent(raw: unknown) {
  return MovieDiscoveryIntentSchema.safeParse(raw);
}

/** Empty intent used as a safe fallback baseline */
export function emptyIntent(): MovieDiscoveryIntent {
  return {
    content_types: [],
    genres: [],
    moods: [],
    similar_to: [],
    max_runtime_minutes: null,
    min_runtime_minutes: null,
    languages: [],
    original_languages: [],
    audio_languages: [],
    subtitle_languages: [],
    years: [],
    avoid: [],
    tone: null,
    confidence: 0.3,
  };
}
