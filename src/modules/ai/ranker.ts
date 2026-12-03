import { MovieDiscoveryIntent } from "./intent-schema";
import { MediaListItem } from "@/modules/media/service";
import { LanguageKind, resolveLanguageMeta } from "@/modules/media/language-utils";

export interface RankedResult {
  media: MediaListItem;
  fitScore: number;
  /** Top-2 human-readable feature labels that drove this score */
  topFeatures: [string, string?];
}

interface RankingWeights {
  moodMatch: number;
  genreMatch: number;
  runtimeFit: number;
  qualitySignal: number;
  avoidPenalty: number;
}

const DEFAULT_WEIGHTS: RankingWeights = {
  moodMatch: 0.42,
  genreMatch: 0.28,
  runtimeFit: 0.15,
  qualitySignal: 0.15,
  avoidPenalty: 0.5,
};

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const TOKEN_EQUIVALENTS: Record<string, string[]> = {
  light: ["light", "lighthearted"],
  lighthearted: ["lighthearted", "light"],
  dark: ["dark", "dark-gritty"],
  "dark-gritty": ["dark-gritty", "dark"],
  "science-fiction": ["science-fiction", "sci-fi"],
  "sci-fi": ["sci-fi", "science-fiction"],
};

function tokenMatches(requested: string, candidateValues: string[]): boolean {
  const normReq = normalizeToken(requested);
  const reqRaw = requested.toLowerCase().trim();
  const equivs = new Set(TOKEN_EQUIVALENTS[normReq] ?? [normReq]);

  return candidateValues.some((val) => {
    const normVal = normalizeToken(val);
    if (equivs.has(normVal)) return true;
    return val.toLowerCase().includes(reqRaw) || normVal.includes(normReq);
  });
}

function matchesLanguageConstraint(
  item: MediaListItem,
  requested: string[],
  requiredKind?: LanguageKind
): boolean {
  if (requested.length === 0) return true;

  const targetKeys = new Set<string>();
  for (const req of requested) {
    const meta = resolveLanguageMeta(req);
    targetKeys.add(req.toLowerCase().trim());
    targetKeys.add(meta.code.toLowerCase());
    targetKeys.add(meta.slug.toLowerCase());
  }

  if (requiredKind) {
    if (!item.languageDetails || item.languageDetails.length === 0) {
      return false;
    }
    return item.languageDetails.some(
      (ld) =>
        ld.kind === requiredKind &&
        (targetKeys.has(ld.code.toLowerCase()) ||
          targetKeys.has(ld.slug.toLowerCase()) ||
          targetKeys.has(ld.name.toLowerCase()))
    );
  }

  if (item.languageDetails && item.languageDetails.length > 0) {
    return item.languageDetails.some(
      (ld) =>
        targetKeys.has(ld.code.toLowerCase()) ||
        targetKeys.has(ld.slug.toLowerCase()) ||
        targetKeys.has(ld.name.toLowerCase())
    );
  }

  return item.languages.some((code) => {
    const meta = resolveLanguageMeta(code);
    return (
      targetKeys.has(code.toLowerCase()) ||
      targetKeys.has(meta.code.toLowerCase()) ||
      targetKeys.has(meta.slug.toLowerCase())
    );
  });
}

/**
 * Rank a pool of candidates against the parsed intent.
 *
 * Hard filters applied here:
 *  - avoid[] genres/moods/titles → item excluded
 *  - max_runtime_minutes / min_runtime_minutes → item excluded if runtime missing or out of range
 *  - years[] → item excluded if release year not in requested years
 *  - content_types → item excluded if type not in list (only when list is non-empty)
 *
 * Returns up to `limit` results sorted by descending fitScore.
 */
export function rankCandidates(
  candidates: MediaListItem[],
  intent: MovieDiscoveryIntent,
  limit = 12,
  weights: RankingWeights = DEFAULT_WEIGHTS
): RankedResult[] {
  const avoidSet = new Set(intent.avoid.map((a) => a.toLowerCase()));

  const results: RankedResult[] = [];

  for (const item of candidates) {
    const itemGenres = item.genres.map((g) => g.toLowerCase());
    const itemMoods = item.moods.map((m) => m.toLowerCase());

    // --- Hard filter: content type ---
    if (intent.content_types.length > 0) {
      const normalizedTypes = intent.content_types.map((t) =>
        t.toLowerCase().replace("-", "_")
      );
      const itemTypeNorm = item.type.toLowerCase();
      if (!normalizedTypes.includes(itemTypeNorm)) continue;
    }

    // --- Hard filter: avoid ---
    const titleLower = item.title.toLowerCase();
    if (
      avoidSet.size > 0 &&
      [...itemGenres, ...itemMoods, titleLower].some((v) => avoidSet.has(v))
    ) {
      continue;
    }

    // --- Hard filter: release year(s) ---
    if (intent.years && intent.years.length > 0) {
      if (!item.releaseDate) continue;
      const itemYear = new Date(item.releaseDate).getUTCFullYear();
      if (!intent.years.includes(itemYear)) continue;
    }

    // --- Hard filter: strict runtime compatibility ---
    if (intent.max_runtime_minutes !== null && intent.max_runtime_minutes !== undefined) {
      if (
        typeof item.runtimeMinutes !== "number" ||
        item.runtimeMinutes <= 0 ||
        item.runtimeMinutes > intent.max_runtime_minutes
      ) {
        continue;
      }
    }
    if (intent.min_runtime_minutes !== null && intent.min_runtime_minutes !== undefined) {
      if (
        typeof item.runtimeMinutes !== "number" ||
        item.runtimeMinutes < intent.min_runtime_minutes
      ) {
        continue;
      }
    }

    // --- Hard filter: languages (distinguishing original, audio/dubbed, subtitles) ---
    if (intent.languages && intent.languages.length > 0) {
      if (!matchesLanguageConstraint(item, intent.languages)) continue;
    }
    if (intent.original_languages && intent.original_languages.length > 0) {
      if (!matchesLanguageConstraint(item, intent.original_languages, "original")) continue;
    }
    if (intent.audio_languages && intent.audio_languages.length > 0) {
      if (!matchesLanguageConstraint(item, intent.audio_languages, "audio")) continue;
    }
    if (intent.subtitle_languages && intent.subtitle_languages.length > 0) {
      if (!matchesLanguageConstraint(item, intent.subtitle_languages, "subtitle")) continue;
    }

    // --- Scoring ---
    let score = 0;
    const features: { label: string; delta: number }[] = [];

    // Mood match
    const moodHits = intent.moods.filter((m) => tokenMatches(m, item.moods));
    if (moodHits.length > 0) {
      const moodScore =
        weights.moodMatch * Math.min(1, moodHits.length / Math.max(1, intent.moods.length));
      score += moodScore;
      features.push({ label: "mood match", delta: moodScore });
    }

    // Genre match
    const genreHits = intent.genres.filter((g) => tokenMatches(g, item.genres));
    if (genreHits.length > 0) {
      const genreScore =
        weights.genreMatch * Math.min(1, genreHits.length / Math.max(1, intent.genres.length));
      score += genreScore;
      features.push({ label: "genre match", delta: genreScore });
    }

    // Runtime fit (bonus for fitting in time window)
    if (
      intent.max_runtime_minutes &&
      item.runtimeMinutes &&
      item.runtimeMinutes <= intent.max_runtime_minutes
    ) {
      const runtimeScore = weights.runtimeFit;
      score += runtimeScore;
      features.push({ label: "runtime fit", delta: runtimeScore });
    }

    // Quality signal: normalized rating (0–1)
    if (item.rating) {
      const qualityScore = weights.qualitySignal * (item.rating / 10);
      score += qualityScore;
      features.push({ label: "highly rated", delta: qualityScore });
    }

    const hasLanguageFilter =
      (intent.languages?.length ?? 0) > 0 ||
      (intent.original_languages?.length ?? 0) > 0 ||
      (intent.audio_languages?.length ?? 0) > 0 ||
      (intent.subtitle_languages?.length ?? 0) > 0;
    if (hasLanguageFilter) {
      score += 0.12;
      features.push({ label: "language match", delta: 0.25 });
    }

    // Ensure minimum baseline
    score = Math.max(0.5, Math.min(0.99, score + 0.3));

    // Pick top-2 features by delta
    features.sort((a, b) => b.delta - a.delta);
    const topFeatures: [string, string?] = [
      features[0]?.label ?? "catalog pick",
      features[1]?.label,
    ];

    results.push({ media: item, fitScore: parseFloat(score.toFixed(2)), topFeatures });
  }

  results.sort((a, b) => b.fitScore - a.fitScore);
  return results.slice(0, limit);
}
