import { MovieDiscoveryIntent } from "./intent-schema";
import { MediaListItem } from "@/modules/media/service";

/**
 * Generate a 1–2 sentence plain-English explanation of why this media was recommended.
 *
 * Rules (from docs/06-AI-RECOMMENDATION-SKILL.md §10.6):
 * - Ground in matched features only; never claim facts not in the data
 * - Never mention internal ranking weights, memory keys, or hidden reasoning
 * - Never claim provider availability unless availability data is passed
 * - Keep it under 180 characters per sentence
 */
export function generateExplanation(
  media: MediaListItem,
  intent: MovieDiscoveryIntent,
  topFeatures: [string, string?]
): string {
  const parts: string[] = [];

  // Opening: matched moods/genres
  const intentMoods = intent.moods.slice(0, 2).join(" and ");
  const intentGenres = intent.genres.slice(0, 2).join(", ");

  if (intentMoods && intentGenres) {
    parts.push(`A ${intentGenres} title that matches your request for ${intentMoods} content.`);
  } else if (intentMoods) {
    parts.push(`Matches your request for ${intentMoods} content.`);
  } else if (intentGenres) {
    parts.push(`A strong pick in ${intentGenres}.`);
  } else {
    parts.push(`A well-regarded ${media.type.replace("_", " ").toLowerCase()}.`);
  }

  // Second sentence: specific feature details
  const featureDetails: string[] = [];

  if (topFeatures[0] === "runtime fit" && media.runtimeMinutes && intent.max_runtime_minutes) {
    featureDetails.push(
      `Runs ${media.runtimeMinutes} minutes, well within your ${intent.max_runtime_minutes}-minute window.`
    );
  } else if (topFeatures[0] === "highly rated" && media.rating) {
    featureDetails.push(`Carries a ${media.rating.toFixed(1)}/10 rating.`);
  } else if (topFeatures[1] === "runtime fit" && media.runtimeMinutes) {
    featureDetails.push(`Runtime: ${media.runtimeMinutes} minutes.`);
  } else if (topFeatures[1] === "highly rated" && media.rating) {
    featureDetails.push(`Rated ${media.rating.toFixed(1)}/10.`);
  }

  if (featureDetails.length > 0) {
    parts.push(featureDetails[0]);
  }

  return parts.join(" ").trim();
}
