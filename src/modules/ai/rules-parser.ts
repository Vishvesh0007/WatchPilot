import { IntentParseContext } from "@/adapters/llm/types";
import { MovieDiscoveryIntent, emptyIntent } from "./intent-schema";

// ---------------------------------------------------------------------------
// Keyword maps
// ---------------------------------------------------------------------------

const GENRE_KEYWORDS: Record<string, string[]> = {
  "science-fiction": ["sci-fi", "science fiction", "space", "futuristic", "cyberpunk", "dystopia"],
  action: ["action", "fight", "battle", "explosion", "chase"],
  drama: ["drama", "emotional", "relationship", "family", "grief", "sad"],
  comedy: ["comedy", "funny", "hilarious", "laugh", "humor", "comic"],
  horror: ["horror", "scary", "terrifying", "haunted", "ghost", "monster"],
  thriller: ["thriller", "suspense", "mystery", "detective", "crime"],
  romance: ["romance", "romantic", "love story", "love"],
  fantasy: ["fantasy", "magic", "wizard", "dragon", "epic fantasy", "sword"],
  animation: ["animated", "animation", "cartoon"],
  documentary: ["documentary", "docuseries", "true story", "real life"],
  adventure: ["adventure", "journey", "quest", "exploration"],
  "psychological-thriller": ["psychological", "mind-bending", "mindbending", "twist", "unpredictable"],
  "slice-of-life": ["slice of life", "everyday", "cozy", "wholesome"],
};

const MOOD_KEYWORDS: Record<string, string[]> = {
  emotional: ["emotional", "touching", "tear", "cry", "moving", "heartfelt", "sentimental"],
  funny: ["funny", "laugh", "humor", "comedy", "silly", "hilarious", "lighthearted"],
  tense: ["tense", "edge of seat", "gripping", "suspenseful", "nail-biting"],
  "mind-bending": ["mind-bending", "mindbend", "confusing", "psychological", "complex plot", "twist"],
  light: ["light", "easy", "relaxing", "calm", "chill", "casual"],
  inspirational: ["inspire", "motivating", "uplifting", "hopeful", "empowering"],
  dark: ["dark", "gritty", "grim", "bleak", "disturbing", "intense"],
};

const CONTENT_TYPE_KEYWORDS: Record<string, string[]> = {
  movie: ["movie", "film", "feature"],
  anime_movie: ["anime movie", "anime film"],
  tv_series: ["tv series", "tv show", "series", "show", "season"],
  anime_series: ["anime", "manga adaptation", "anime series"],
};

const LANGUAGE_KEYWORDS: Record<string, string[]> = {
  ja: ["japanese", "japan", "anime"],
  ko: ["korean", "korea", "kdrama", "k-drama"],
  fr: ["french", "france"],
  es: ["spanish", "spain", "spanish-language"],
  hi: ["hindi", "bollywood", "indian"],
  zh: ["chinese", "mandarin", "cantonese"],
  en: ["english"],
};

const RUNTIME_PATTERNS = [
  { re: /under\s+(\d+)\s*(?:min(?:utes?)?|m\b)/i, type: "max" as const },
  { re: /less\s+than\s+(\d+)\s*(?:min(?:utes?)?|m\b)/i, type: "max" as const },
  { re: /(?:at\s+most|within)\s+(\d+)\s*(?:min(?:utes?)?|m\b)/i, type: "max" as const },
  { re: /under\s+(\d+)\s*h(?:ours?)?/i, type: "max_h" as const },
  { re: /less\s+than\s+(\d+)\s*h(?:ours?)?/i, type: "max_h" as const },
  { re: /over\s+(\d+)\s*(?:min(?:utes?)?|m\b)/i, type: "min" as const },
  { re: /at\s+least\s+(\d+)\s*(?:min(?:utes?)?|m\b)/i, type: "min" as const },
];

const YEAR_PATTERN = /\b(19[5-9]\d|20[0-2]\d)\b/g;

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

function matchKeywords(
  text: string,
  map: Record<string, string[]>
): string[] {
  const lower = text.toLowerCase();
  return Object.entries(map)
    .filter(([, keywords]) => keywords.some((kw) => lower.includes(kw)))
    .map(([key]) => key);
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

/**
 * Pure rules-based intent parser.
 * No external API calls. Always returns a valid MovieDiscoveryIntent.
 */
export function rulesBasedParse(
  query: string,
  ctx: IntentParseContext = {}
): MovieDiscoveryIntent {
  const lower = query.toLowerCase();
  const intent = emptyIntent();

  // Content types
  intent.content_types = matchKeywords(lower, CONTENT_TYPE_KEYWORDS);
  if (intent.content_types.length === 0) intent.content_types = ["movie"];

  // Genres
  intent.genres = matchKeywords(lower, GENRE_KEYWORDS);

  // Moods
  intent.moods = matchKeywords(lower, MOOD_KEYWORDS);

  // Merge session mood
  if (ctx.session?.mood) {
    const sessionMood = ctx.session.mood.toLowerCase();
    if (!intent.moods.includes(sessionMood)) {
      intent.moods.unshift(sessionMood);
    }
  }

  // Languages
  intent.languages = matchKeywords(lower, LANGUAGE_KEYWORDS);

  // Runtime
  for (const { re, type } of RUNTIME_PATTERNS) {
    const m = query.match(re);
    if (m) {
      const val = parseInt(m[1], 10);
      if (type === "max") intent.max_runtime_minutes = val;
      else if (type === "max_h") intent.max_runtime_minutes = val * 60;
      else if (type === "min") intent.min_runtime_minutes = val;
      break;
    }
  }

  // Session time available
  if (ctx.session?.time_available_minutes && !intent.max_runtime_minutes) {
    intent.max_runtime_minutes = ctx.session.time_available_minutes;
  }

  // Years
  const yearMatches = [...query.matchAll(YEAR_PATTERN)];
  intent.years = yearMatches.map((m) => parseInt(m[1], 10));

  // Avoid patterns: "no gore", "no subtitles", "not horror"
  const avoidMatch = lower.match(/\b(?:no|not|avoid|without)\s+([\w\s-]+?)(?:\s+(?:and|or|,)|$)/gi);
  if (avoidMatch) {
    intent.avoid = avoidMatch
      .map((m) =>
        m
          .replace(/\b(?:no|not|avoid|without)\s+/i, "")
          .trim()
          .toLowerCase()
      )
      .filter((v) => v.length > 1);
  }

  // Confidence: based on how many signals we found
  const signals =
    intent.genres.length +
    intent.moods.length +
    (intent.max_runtime_minutes ? 1 : 0) +
    intent.languages.length;
  intent.confidence = Math.min(0.85, 0.35 + signals * 0.1);

  return intent;
}
