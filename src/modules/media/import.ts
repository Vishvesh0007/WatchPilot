import fs from "fs";
import path from "path";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { NormalizedMedia } from "@/adapters/metadata/interface";
import { normalizeGenreSlug } from "./genre-helpers";
import { findOrCreateLanguage, normalizeLanguageKind } from "./language-helpers";

interface MoodMapping {
  genre: string;
  moods: string[];
}

let cachedMoodMappings: MoodMapping[] | null = null;

function getMoodMappings(): MoodMapping[] {
  if (cachedMoodMappings) return cachedMoodMappings;
  try {
    const filePath = path.resolve(process.cwd(), "prisma/seed/fixtures/mood-mappings.json");
    if (fs.existsSync(filePath)) {
      const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      cachedMoodMappings = data.mappings || [];
      return cachedMoodMappings!;
    }
  } catch (err) {
    logger.warn("Could not load mood mappings", {}, err);
  }
  return [];
}

export async function importMediaItem(item: NormalizedMedia): Promise<string> {
  // Check if media already exists by externalIds or title
  const existing = await db.media.findFirst({
    where: {
      OR: [
        { title: item.title, type: item.type },
      ],
    },
  });

  const lockedFields = (existing?.lockedFields as string[]) || [];

  const updateData: Record<string, any> = {};

  if (!lockedFields.includes("title")) updateData.title = item.title;
  if (!lockedFields.includes("originalTitle")) updateData.originalTitle = item.originalTitle ?? null;
  if (!lockedFields.includes("synopsis")) updateData.synopsis = item.synopsis ?? null;
  if (!lockedFields.includes("releaseDate")) updateData.releaseDate = item.releaseDate ? new Date(item.releaseDate) : null;
  if (!lockedFields.includes("runtimeMinutes")) updateData.runtimeMinutes = item.runtimeMinutes ?? null;
  if (!lockedFields.includes("originCountry")) updateData.originCountry = item.originCountry ?? null;
  if (!lockedFields.includes("rating")) updateData.rating = item.rating ?? null;
  if (!lockedFields.includes("ratingCount")) updateData.ratingCount = item.ratingCount;
  if (!lockedFields.includes("popularity")) updateData.popularity = item.popularity;
  if (!lockedFields.includes("posterUrl")) updateData.posterUrl = item.posterUrl ?? null;
  if (!lockedFields.includes("backdropUrl")) updateData.backdropUrl = item.backdropUrl ?? null;
  if (!lockedFields.includes("trailerUrl")) updateData.trailerUrl = item.trailerUrl ?? null;

  updateData.externalIds = item.externalIds;
  updateData.sourceUpdatedAt = new Date(item.sourceUpdatedAt);

  let mediaId: string;

  if (existing) {
    await db.media.update({
      where: { id: existing.id },
      data: updateData,
    });
    mediaId = existing.id;
  } else {
    const created = await db.media.create({
      data: {
        type: item.type,
        ...updateData,
        title: item.title,
      },
    });
    mediaId = created.id;
  }

  // Sync Genres & Moods
  const moodMappings = getMoodMappings();
  const assignedMoodSlugs = new Set<string>();

  for (const rawGenreName of item.genres) {
    const cleanName = rawGenreName.trim().replace(/\s+/g, " ");
    const slug = normalizeGenreSlug(cleanName);
    if (!cleanName || !slug) continue;

    let genre = await db.genre.findFirst({
      where: {
        OR: [{ slug }, { name: { equals: cleanName, mode: "insensitive" } }],
      },
    });
    if (!genre) {
      genre = await db.genre.create({
        data: { slug, name: cleanName },
      });
    }

    await db.mediaGenre.upsert({
      where: { mediaId_genreId: { mediaId, genreId: genre.id } },
      update: {},
      create: { mediaId, genreId: genre.id },
    });

    const mapping = moodMappings.find((m) => m.genre === genre.slug);
    if (mapping) {
      mapping.moods.forEach((m) => assignedMoodSlugs.add(m));
    }
  }

  // Link Moods
  for (const moodSlug of assignedMoodSlugs) {
    const mood = await db.mood.findUnique({ where: { slug: moodSlug } });
    if (mood) {
      await db.mediaMood.upsert({
        where: { mediaId_moodId: { mediaId, moodId: mood.id } },
        update: {},
        create: { mediaId, moodId: mood.id, weight: 1.0 },
      });
    }
  }

  // Sync Languages (idempotent; resolves/links Language records without guessing dubs)
  for (const lang of item.languages) {
    const cleanCode = lang.code?.trim().toLowerCase();
    if (!cleanCode) continue;
    const normalizedKind = normalizeLanguageKind(lang.kind);
    const langRecord = await findOrCreateLanguage(cleanCode);
    const canonicalCode = (langRecord.code || cleanCode).toLowerCase();

    await db.mediaLanguage.upsert({
      where: {
        mediaId_code_kind: { mediaId, code: canonicalCode, kind: normalizedKind },
      },
      update: { languageId: langRecord.id },
      create: {
        mediaId,
        languageId: langRecord.id,
        code: canonicalCode,
        kind: normalizedKind,
      },
    });
  }

  // Sync Aliases
  for (const alias of item.aliases) {
    const existingAlias = await db.mediaAlias.findFirst({
      where: { mediaId, alias: alias.alias },
    });
    if (!existingAlias) {
      await db.mediaAlias.create({
        data: { mediaId, alias: alias.alias, locale: alias.locale ?? null },
      });
    }
  }

  // Sync Credits
  for (const credit of item.credits) {
    let person = await db.person.findFirst({ where: { name: credit.name } });
    if (!person) {
      person = await db.person.create({ data: { name: credit.name } });
    }

    await db.mediaCredit.upsert({
      where: {
        mediaId_personId_role: {
          mediaId,
          personId: person.id,
          role: credit.role,
        },
      },
      update: { character: credit.character ?? null, position: credit.position },
      create: {
        mediaId,
        personId: person.id,
        role: credit.role,
        character: credit.character ?? null,
        position: credit.position,
      },
    });
  }

  // Sync Availability
  for (const av of item.availability) {
    const provider = await db.provider.findUnique({ where: { name: av.provider } });
    if (provider) {
      // Find existing availability row
      const existingAv = await db.mediaAvailability.findFirst({
        where: { mediaId, providerId: provider.id, region: av.region, type: av.type },
      });

      if (existingAv) {
        await db.mediaAvailability.update({
          where: { id: existingAv.id },
          data: {
            url: av.url,
            quality: av.quality ?? null,
            audio: av.audio ?? null,
            price: av.price ? av.price : null,
            currency: av.currency ?? null,
            lastCheckedAt: new Date(),
          },
        });
      } else {
        await db.mediaAvailability.create({
          data: {
            mediaId,
            providerId: provider.id,
            type: av.type,
            region: av.region,
            url: av.url,
            quality: av.quality ?? null,
            audio: av.audio ?? null,
            price: av.price ? av.price : null,
            currency: av.currency ?? null,
            source: item.source,
            lastCheckedAt: new Date(),
          },
        });
      }
    }
  }

  return mediaId;
}
