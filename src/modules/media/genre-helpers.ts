import { db } from "@/lib/db";

export function normalizeGenreSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function validateGenreIds(
  genreIds: string[]
): Promise<{ valid: true; uniqueIds: string[] } | { valid: false; invalidIds: string[] }> {
  const uniqueIds = Array.from(new Set(genreIds.map((id) => id.trim()).filter(Boolean)));
  if (uniqueIds.length === 0) {
    return { valid: true, uniqueIds: [] };
  }

  const found = await db.genre.findMany({
    where: { id: { in: uniqueIds } },
    select: { id: true },
  });

  const foundSet = new Set(found.map((g) => g.id));
  const invalidIds = uniqueIds.filter((id) => !foundSet.has(id));
  if (invalidIds.length > 0) {
    return { valid: false, invalidIds };
  }

  return { valid: true, uniqueIds };
}
