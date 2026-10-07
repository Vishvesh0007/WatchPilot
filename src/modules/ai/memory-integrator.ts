import { MovieDiscoveryIntent } from "./intent-schema";

export interface MemoryFact {
  key: string;
  value: unknown;
  source: "EXPLICIT" | "INFERRED" | "BEHAVIORAL";
  confidence: number;
  expiresAt?: Date | null;
  createdAt?: Date;
}

/**
 * Decay formula from docs/05-MEMORY-SPEC.md §11.5:
 * new_confidence = old_confidence × 0.5^(days_elapsed / half_life)
 */
function decayedConfidence(fact: MemoryFact): number {
  if (fact.source === "EXPLICIT") return fact.confidence;

  const halfLifeDays = fact.source === "BEHAVIORAL" ? 30 : 2; // behavioral=30d, temporary=2d
  const createdAt = fact.createdAt ?? new Date(0);
  const daysElapsed = (Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24);
  return fact.confidence * Math.pow(0.5, daysElapsed / halfLifeDays);
}

/**
 * Apply user memory items to augment the parsed intent.
 *
 * Precedence (docs §11.4):
 * explicit request (already in intent) > session > explicit long-term > behavioral (decayed)
 *
 * Only applies high-confidence (>0.5 decayed) facts that don't conflict with
 * explicit constraints already in the intent.
 */
export function applyMemory(
  intent: MovieDiscoveryIntent,
  memories: MemoryFact[]
): MovieDiscoveryIntent {
  if (!memories.length) return intent;

  const updated = { ...intent };

  // Filter expired and low-confidence
  const active = memories
    .filter((m) => !m.expiresAt || m.expiresAt > new Date())
    .map((m) => ({ ...m, effectiveConfidence: decayedConfidence(m) }))
    .filter((m) => m.effectiveConfidence > 0.3)
    .sort((a, b) => b.effectiveConfidence - a.effectiveConfidence);

  for (const fact of active) {
    // preferred_genres — merge if intent genres list is empty
    if (
      fact.key === "preferred_genres" &&
      updated.genres.length === 0 &&
      Array.isArray(fact.value)
    ) {
      updated.genres = (fact.value as string[]).slice(0, 3);
    }

    // preferred_content_types — merge if intent types list is empty
    if (
      fact.key === "preferred_content_types" &&
      updated.content_types.length === 0 &&
      Array.isArray(fact.value)
    ) {
      updated.content_types = (fact.value as string[]).slice(0, 2);
    }

    // disliked_genres — add to avoid if not already there
    if (fact.key === "disliked_genres" && Array.isArray(fact.value)) {
      const additional = (fact.value as string[]).filter(
        (g) => !updated.avoid.includes(g)
      );
      updated.avoid = [...updated.avoid, ...additional];
    }

    // preferred_runtime — only apply if intent has no runtime constraint
    if (
      fact.key === "preferred_max_runtime" &&
      typeof fact.value === "number" &&
      updated.max_runtime_minutes === null
    ) {
      updated.max_runtime_minutes = fact.value as number;
    }

    // preferred_languages — merge if intent has no language constraint
    if (
      fact.key === "preferred_languages" &&
      updated.languages.length === 0 &&
      Array.isArray(fact.value)
    ) {
      updated.languages = (fact.value as string[]).slice(0, 3);
    }
  }

  return updated;
}
