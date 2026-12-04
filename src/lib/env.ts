import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .default("postgresql://user:password@localhost:5432/watchpilot"),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  AUTH_SECRET: z
    .string()
    .min(16, "AUTH_SECRET must be at least 16 characters")
    .default("watchpilot-super-secret-auth-key-minimum-32-chars!"),
  AUTH_URL: z.string().url().default("http://localhost:3000"),
  WATCHPILOT_OWNER_EMAIL: z
    .string()
    .trim()
    .email()
    .optional()
    .or(z.literal("").transform(() => undefined)),
  EMAIL_SERVER: z
    .string()
    .trim()
    .optional()
    .or(z.literal("").transform(() => undefined)),
  EMAIL_API_KEY: z
    .string()
    .trim()
    .optional()
    .or(z.literal("").transform(() => undefined)),
  EMAIL_FROM: z
    .string()
    .trim()
    .min(3)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  TMDB_API_READ_TOKEN: z.string().optional(),
  TMDB_API_KEY: z.string().optional(),
  JIKAN_BASE_URL: z.string().url().default("https://api.jikan.moe/v4"),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().default("gemini-2.0-flash"),
  STORAGE_ENDPOINT: z.string().optional(),
  STORAGE_BUCKET: z.string().optional(),
  STORAGE_ACCESS_KEY_ID: z.string().optional(),
  STORAGE_SECRET_ACCESS_KEY: z.string().optional(),
  STORAGE_PUBLIC_BASE_URL: z.string().optional(),
  DEFAULT_REGION: z.string().length(2).default("IN"),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
});

export type Env = z.infer<typeof envSchema>;

function parseEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.error("❌ Invalid environment variables:", result.error.format());
    throw new Error(
      `Environment validation failed: ${result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")}`
    );
  }
  return result.data;
}

export const env = parseEnv();
