export type LanguageKind = "original" | "audio" | "subtitle";

export interface StandardLanguageDef {
  slug: string;
  name: string;
  code: string;
}

export const STANDARD_LANGUAGES: StandardLanguageDef[] = [
  { slug: "english", name: "English", code: "en" },
  { slug: "hindi", name: "Hindi", code: "hi" },
  { slug: "japanese", name: "Japanese", code: "ja" },
  { slug: "korean", name: "Korean", code: "ko" },
  { slug: "tamil", name: "Tamil", code: "ta" },
  { slug: "telugu", name: "Telugu", code: "te" },
  { slug: "malayalam", name: "Malayalam", code: "ml" },
  { slug: "kannada", name: "Kannada", code: "kn" },
  { slug: "bengali", name: "Bengali", code: "bn" },
  { slug: "marathi", name: "Marathi", code: "mr" },
  { slug: "punjabi", name: "Punjabi", code: "pa" },
  { slug: "spanish", name: "Spanish", code: "es" },
  { slug: "french", name: "French", code: "fr" },
  { slug: "german", name: "German", code: "de" },
  { slug: "italian", name: "Italian", code: "it" },
  { slug: "chinese", name: "Chinese", code: "zh" },
  { slug: "mandarin", name: "Mandarin", code: "cmn" },
  { slug: "arabic", name: "Arabic", code: "ar" },
  { slug: "russian", name: "Russian", code: "ru" },
  { slug: "portuguese", name: "Portuguese", code: "pt" },
  { slug: "turkish", name: "Turkish", code: "tr" },
  { slug: "thai", name: "Thai", code: "th" },
];

const BY_CODE = new Map<string, StandardLanguageDef>();
const BY_SLUG = new Map<string, StandardLanguageDef>();

for (const lang of STANDARD_LANGUAGES) {
  BY_CODE.set(lang.code.toLowerCase(), lang);
  BY_SLUG.set(lang.slug.toLowerCase(), lang);
}

export function normalizeLanguageSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function normalizeLanguageKind(kind?: string | null): LanguageKind {
  const lower = (kind ?? "").toLowerCase().trim();
  if (lower === "original") return "original";
  if (lower === "subtitle" || lower === "sub" || lower === "subtitles") return "subtitle";
  return "audio";
}

export function resolveLanguageMeta(identifier: string): StandardLanguageDef {
  const clean = identifier.trim();
  const lower = clean.toLowerCase();
  const byCode = BY_CODE.get(lower);
  if (byCode) return byCode;

  const slug = normalizeLanguageSlug(clean);
  const bySlug = BY_SLUG.get(slug);
  if (bySlug) return bySlug;

  const displayName = clean
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

  return {
    slug: slug || lower,
    name: displayName || clean.toUpperCase(),
    code: slug || lower,
  };
}

export function getLanguageDisplayName(identifier: string): string {
  return resolveLanguageMeta(identifier).name;
}
