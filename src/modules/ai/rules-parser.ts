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
  happy: ["happy", "joyful", "cheerful", "upbeat", "good mood", "smile"],
  "feel-good": ["feel-good", "feel good", "wholesome", "comforting", "positive"],
  motivational: ["motivational", "motivation", "unmotivated", "motivate", "lazy", "burnout", "discouraged", "pump me up"],
  inspirational: ["inspire", "inspirational", "inspired", "motivating", "empowering", "courage", "dream"],
  uplifting: ["uplifting", "uplift", "hopeful", "brighten"],
  emotional: ["emotional", "touching", "tear", "cry", "moving", "heartfelt", "sentimental", "deeply moving"],
  funny: ["funny", "laugh", "humor", "comedy", "silly", "hilarious", "lighthearted", "fun"],
  tense: ["tense", "edge of seat", "gripping", "nail-biting"],
  "mind-bending": ["mind-bending", "mindbending", "mind-blowing", "mind blowing", "confusing", "psychological", "complex plot", "twist", "brainy"],
  light: ["light", "lighthearted", "easy", "relaxing", "calm", "chill", "casual", "stress-free"],
  sad: ["sad", "melancholy", "heartbreak", "tragic", "grief"],
  romantic: ["romantic", "love story", "date night", "sweet"],
  peaceful: ["peaceful", "serene", "slow", "meditative", "gentle"],
  adventurous: ["adventurous", "exciting", "epic", "journey"],
  dark: ["dark", "gritty", "grim", "bleak", "disturbing", "intense"],
  heartwarming: ["heartwarming", "warm", "cozy", "touching"],
  nostalgic: ["nostalgic", "classic", "retro", "throwback", "childhood"],
  thrilling: ["thrilling", "adrenaline", "fast-paced", "action-packed"],
  suspenseful: ["suspenseful", "suspense", "mystery", "whodunit", "paranoia"],
  "thought-provoking": ["thought-provoking", "philosophical", "smart", "intellectual", "meaningful"],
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

  // Years (supports explicit years like 1990, ranges "2000 to 2005", and decades "2000s" / "1990s")
  const years = new Set<number>();
  const decadePattern = /\b(19[5-9]0|20[0-2]0)s\b/gi;
  for (const m of query.matchAll(decadePattern)) {
    const startYear = parseInt(m[1], 10);
    for (let y = startYear; y <= startYear + 9; y++) {
      years.add(y);
    }
  }

  const rangePattern = /\b(?:between|from)\s+(19[5-9]\d|20[0-2]\d)\s+(?:and|to|-)\s+(19[5-9]\d|20[0-2]\d)\b/gi;
  for (const m of query.matchAll(rangePattern)) {
    const a = parseInt(m[1], 10);
    const b = parseInt(m[2], 10);
    const min = Math.min(a, b);
    const max = Math.min(Math.max(a, b), min + 30);
    for (let y = min; y <= max; y++) {
      years.add(y);
    }
  }

  const yearMatches = [...query.matchAll(YEAR_PATTERN)];
  for (const m of yearMatches) {
    years.add(parseInt(m[1], 10));
  }
  intent.years = Array.from(years).sort((a, b) => a - b);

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
    (intent.years.length > 0 ? 1 : 0) +
    intent.languages.length;
  intent.confidence = Math.min(0.85, 0.35 + signals * 0.1);

  return intent;
}
