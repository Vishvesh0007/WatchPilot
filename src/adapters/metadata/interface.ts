import { z } from "zod";

export const MediaTypeSchema = z.enum([
  "MOVIE",
  "ANIME_MOVIE",
  "TV_SERIES",
  "ANIME_SERIES",
  "TV_SHOW",
  "SPECIAL",
]);
export type MediaType = z.infer<typeof MediaTypeSchema>;

export const CreditSchema = z.object({
  name: z.string(),
  role: z.string(), // "director", "actor", "studio", "writer", etc.
  character: z.string().optional(),
  position: z.number().default(0),
});
export type NormalizedCredit = z.infer<typeof CreditSchema>;

export const NormalizedMediaSchema = z.object({
  type: MediaTypeSchema,
  title: z.string().min(1),
  originalTitle: z.string().optional(),
  synopsis: z.string().optional(),
  releaseDate: z.string().optional(), // ISO date string YYYY-MM-DD
  runtimeMinutes: z.number().int().positive().optional(),
  originCountry: z.string().optional(),
  rating: z.number().min(0).max(10).optional(),
  ratingCount: z.number().int().nonnegative().default(0),
  popularity: z.number().nonnegative().default(0),
  posterUrl: z.string().url().optional(),
  backdropUrl: z.string().url().optional(),
  trailerUrl: z.string().url().optional(),
  externalIds: z.record(z.union([z.string(), z.number()])),
  genres: z.array(z.string()),
  languages: z.array(z.object({ code: z.string(), kind: z.string() })),
  credits: z.array(CreditSchema).default([]),
  aliases: z.array(z.object({ alias: z.string(), locale: z.string().optional() })).default([]),
  availability: z
    .array(
      z.object({
        provider: z.string(),
        type: z.enum(["SUBSCRIPTION", "RENT", "BUY", "FREE", "ADS"]),
        region: z.string(),
        url: z.string().url(),
        quality: z.string().optional(),
        audio: z.string().optional(),
        price: z.number().optional(),
        currency: z.string().optional(),
      })
    )
    .default([]),
  source: z.string(),
  sourceUpdatedAt: z.string(),
});

export type NormalizedMedia = z.infer<typeof NormalizedMediaSchema>;

export interface MetadataAdapter {
  name: string;
  fetchTrending(type?: MediaType, page?: number): Promise<NormalizedMedia[]>;
  search(query: string, type?: MediaType): Promise<NormalizedMedia[]>;
  fetchById(externalId: string): Promise<NormalizedMedia | null>;
}
