import { db as prisma } from "@/lib/db";
import { headers } from "next/headers";

/** Maximum AI recommendation queries per hour per user/IP */
const MAX_QUERIES_PER_HOUR = 10;

/** Maximum estimated token spend (prompt+completion) per single request */
const MAX_TOKENS_PER_REQUEST = 1500;

/**
 * Check whether this user/IP has exceeded the per-hour AI query rate limit.
 * Uses RecommendationEvent table (action="served") as the rate-limit counter.
 *
 * Returns { allowed: boolean; remaining: number; resetAt: Date }
 */
export async function checkRateLimit(
  userId: string | null,
  sessionId: string
): Promise<{ allowed: boolean; remaining: number; resetAt: Date }> {
  const windowStart = new Date(Date.now() - 60 * 60 * 1000); // 1 hour ago
  const resetAt = new Date(windowStart.getTime() + 60 * 60 * 1000);

  try {
    const count = await prisma.recommendationEvent.count({
      where: {
        action: "ai_query",
        createdAt: { gte: windowStart },
        ...(userId ? { userId } : { sessionId }),
      },
    });

    const remaining = Math.max(0, MAX_QUERIES_PER_HOUR - count);
    return { allowed: remaining > 0, remaining, resetAt };
  } catch {
    return { allowed: true, remaining: MAX_QUERIES_PER_HOUR, resetAt };
  }
}

/**
 * Log a warning if the token count exceeds the per-request cap.
 * This is informational only — we don't block after the fact.
 */
export function checkTokenCap(tokensUsed: number, query: string): void {
  if (tokensUsed > MAX_TOKENS_PER_REQUEST) {
    console.warn(
      `[ai/cost-caps] Token cap exceeded: ${tokensUsed} tokens for query="${query.slice(0, 60)}"`
    );
  }
}

/**
 * Get the client's IP address from request headers (best-effort).
 */
export async function getClientIdentifier(): Promise<string> {
  try {
    const hdrs = await headers();
    return (
      hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      hdrs.get("x-real-ip") ??
      "unknown"
    );
  } catch {
    return "unknown";
  }
}
