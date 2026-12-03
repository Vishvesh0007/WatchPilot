import { MediaListItem } from "@/modules/media/service";
import { emptyIntent } from "@/modules/ai/intent-schema";
import { rankCandidates } from "@/modules/ai/ranker";

export interface MoodPickResult {
  media: MediaListItem;
  fitScore: number;
  reason: string;
  topFeatures: [string, string?];
  isExactRuntimeMatch: boolean;
}

export interface MoodPickEvaluation {
  pick: MoodPickResult | null;
  totalExactMatches: number;
  closestAlternative: MoodPickResult | null;
}

export function normalizeTaxonomyToken(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const MOOD_ALIASES: Record<string, string[]> = {
  light: ["light", "lighthearted"],
  lighthearted: ["lighthearted", "light"],
  dark: ["dark", "dark-gritty"],
  "dark-gritty": ["dark-gritty", "dark"],
};

export function mediaMatchesMood(item: MediaListItem, moodSlugOrName: string): boolean {
  const target = normalizeTaxonomyToken(moodSlugOrName);
  if (!target) return false;

  const aliases = new Set(MOOD_ALIASES[target] ?? [target]);

  return item.moods.some((m) => {
    const norm = normalizeTaxonomyToken(m);
    if (aliases.has(norm)) return true;
    return m.toLowerCase().includes(moodSlugOrName.toLowerCase().trim());
  });
}

/**
 * Deterministically picks a title for the Decision Strip Mood Picks mode.
 * Enforces strict mood matching and strict runtime compatibility.
 * Missing runtimeMinutes never matches a numeric runtime constraint.
 */
export function evaluateMoodPick(
  candidates: MediaListItem[],
  selectedMood: string,
  selectedTime: number | "any",
  seenIds: Set<string> = new Set(),
  selectedLanguage?: string
): MoodPickEvaluation {
  const moodMatches = candidates.filter((item) => mediaMatchesMood(item, selectedMood));

  const languageMatched = selectedLanguage
    ? moodMatches.filter((item) => {
        const target = selectedLanguage.toLowerCase().trim();
        if (item.languageDetails && item.languageDetails.length > 0) {
          return item.languageDetails.some(
            (ld) =>
              ld.slug.toLowerCase() === target ||
              ld.code.toLowerCase() === target ||
              ld.name.toLowerCase() === target
          );
        }
        return item.languages.some((code) => code.toLowerCase() === target);
      })
    : moodMatches;

  const runtimeMatched =
    selectedTime === "any"
      ? languageMatched
      : languageMatched.filter(
          (item) =>
            typeof item.runtimeMinutes === "number" &&
            item.runtimeMinutes > 0 &&
            item.runtimeMinutes <= selectedTime
        );

  const unseen = runtimeMatched.filter((item) => !seenIds.has(item.id));
  const activePool = unseen.length > 0 ? unseen : runtimeMatched;

  const intent = {
    ...emptyIntent(),
    moods: [selectedMood],
    max_runtime_minutes: selectedTime === "any" ? null : selectedTime,
  };

  if (activePool.length > 0) {
    const ranked = rankCandidates(activePool, intent, activePool.length);
    const best = ranked[0];
    if (best) {
      const runtimeDetail =
        selectedTime !== "any" && best.media.runtimeMinutes
          ? `runs under ${selectedTime} minutes (${best.media.runtimeMinutes}m)`
          : best.media.runtimeMinutes
            ? `${best.media.runtimeMinutes}m runtime`
            : "flexible runtime";

      return {
        pick: {
          media: best.media,
          fitScore: best.fitScore,
          reason: `Matched your mood (${selectedMood.replace(/-/g, " ")}) and ${runtimeDetail}.`,
          topFeatures: best.topFeatures,
          isExactRuntimeMatch: true,
        },
        totalExactMatches: runtimeMatched.length,
        closestAlternative: null,
      };
    }
  }

  // No exact match under both mood & runtime — optionally identify a mood-only alternative
  let closestAlternative: MoodPickResult | null = null;
  if (selectedTime !== "any" && moodMatches.length > 0) {
    const moodOnlyRanked = rankCandidates(
      moodMatches,
      { ...emptyIntent(), moods: [selectedMood] },
      moodMatches.length
    );
    const alt = moodOnlyRanked[0];
    if (alt) {
      closestAlternative = {
        media: alt.media,
        fitScore: alt.fitScore,
        reason: `Closest mood match for ${selectedMood.replace(/-/g, " ")}, though its runtime (${
          alt.media.runtimeMinutes ? `${alt.media.runtimeMinutes}m` : "unspecified"
        }) is outside your ${selectedTime}m window.`,
        topFeatures: alt.topFeatures,
        isExactRuntimeMatch: false,
      };
    }
  }

  return {
    pick: null,
    totalExactMatches: 0,
    closestAlternative,
  };
}
