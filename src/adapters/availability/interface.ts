import { z } from "zod";

export const AvailabilityTypeEnum = z.enum([
  "SUBSCRIPTION",
  "FREE",
  "ADS",
  "RENT",
  "BUY",
]);
export type AvailabilityType = z.infer<typeof AvailabilityTypeEnum>;

export const AvailabilityItemSchema = z.object({
  id: z.string().optional(),
  provider: z.string().min(1),
  type: AvailabilityTypeEnum,
  region: z.string().length(2), // 2-letter ISO country code e.g. "IN", "US"
  url: z.string().url(),
  quality: z.string().optional(),
  audio: z.string().optional(),
  price: z.number().nonnegative().optional(),
  currency: z.string().optional(),
  source: z.string().default("tmdb"),
  lastCheckedAt: z.union([z.string(), z.date()]),
});
export type AvailabilityItem = z.infer<typeof AvailabilityItemSchema>;

export interface GroupedAvailability {
  subscription: AvailabilityItem[];
  freeAds: AvailabilityItem[];
  rent: AvailabilityItem[];
  buy: AvailabilityItem[];
  outdated: AvailabilityItem[];
  hasStale?: boolean;
  staleItems?: AvailabilityItem[];
}

export interface AvailabilityAdapter {
  name: string;
  attribution: {
    text: string;
    url: string;
  };
  fetchAvailability(
    mediaId: string,
    region?: string
  ): Promise<AvailabilityItem[]>;
}
