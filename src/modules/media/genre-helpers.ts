import { db } from "@/lib/db";

export function normalizeGenreSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function validateTaxonomyIds(
  kind: "genre" | "mood",
  ids: string[]
): Promise<{ valid: true; uniqueIds: string[] } | { valid: false; invalidIds: string[] }> {
  const uniqueIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
  if (uniqueIds.length === 0) {
    return { valid: true, uniqueIds: [] };
  }

  const found =
    kind === "genre"
      ? await db.genre.findMany({ where: { id: { in: uniqueIds } }, select: { id: true } })
      : await db.mood.findMany({ where: { id: { in: uniqueIds } }, select: { id: true } });

  const foundSet = new Set(found.map((item) => item.id));
  const invalidIds = uniqueIds.filter((id) => !foundSet.has(id));
  if (invalidIds.length > 0) {
    return { valid: false, invalidIds };
  }

  return { valid: true, uniqueIds };
}

export function validateGenreIds(genreIds: string[]) {
  return validateTaxonomyIds("genre", genreIds);
}

export function validateMoodIds(moodIds: string[]) {
  return validateTaxonomyIds("mood", moodIds);
}
