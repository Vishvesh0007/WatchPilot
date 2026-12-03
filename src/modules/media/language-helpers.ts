import { db } from "@/lib/db";
import { resolveLanguageMeta } from "./language-utils";

export {
  STANDARD_LANGUAGES,
  normalizeLanguageSlug,
  normalizeLanguageKind,
  resolveLanguageMeta,
  getLanguageDisplayName,
} from "./language-utils";
export type { LanguageKind, StandardLanguageDef } from "./language-utils";

/**
 * Validates that every provided language ID exists in PostgreSQL `Language`.
 */
export async function validateLanguageIds(ids: string[]): Promise<{
  valid: boolean;
  uniqueIds: string[];
  invalidIds: string[];
  records: { id: string; slug: string; name: string; code: string | null }[];
}> {
  const uniqueIds = Array.from(
    new Set(ids.map((id) => id.trim()).filter((id) => id.length > 0))
  );

  if (uniqueIds.length === 0) {
    return { valid: true, uniqueIds: [], invalidIds: [], records: [] };
  }

  const found = await db.language.findMany({
    where: { id: { in: uniqueIds } },
    select: { id: true, slug: true, name: true, code: true },
  });

  const foundIds = new Set(found.map((row) => row.id));
  const invalidIds = uniqueIds.filter((id) => !foundIds.has(id));

  return {
    valid: invalidIds.length === 0,
    uniqueIds,
    invalidIds,
    records: found,
  };
}

/**
 * Idempotently resolves or creates a Language row for metadata adapters / seeding.
 */
export async function findOrCreateLanguage(
  identifier: string
): Promise<{ id: string; slug: string; name: string; code: string | null }> {
  const meta = resolveLanguageMeta(identifier);

  const existing = await db.language.findFirst({
    where: {
      OR: [
        { slug: meta.slug },
        { code: { equals: meta.code, mode: "insensitive" } },
        { name: { equals: meta.name, mode: "insensitive" } },
      ],
    },
    select: { id: true, slug: true, name: true, code: true },
  });

  if (existing) return existing;

  return db.language.create({
    data: {
      slug: meta.slug,
      name: meta.name,
      code: meta.code,
    },
    select: { id: true, slug: true, name: true, code: true },
  });
}
