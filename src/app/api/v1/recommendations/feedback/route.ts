import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db as prisma } from "@/lib/db";
import { getUserId } from "@/lib/user-auth";
import { getMediaById } from "@/modules/media/service";

const FeedbackBodySchema = z.object({
  mediaId: z.string().min(1),
  action: z.enum([
    "clicked",
    "saved",
    "watched",
    "dismissed",
    "not_interested",
    "rated",
  ]),
  sessionId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_JSON", message: "Body must be JSON" } },
      { status: 400 }
    );
  }

  const parsed = FeedbackBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_FAILED",
          message: "Invalid feedback",
          details: parsed.error.flatten().fieldErrors,
        },
      },
      { status: 400 }
    );
  }

  const { mediaId, action, sessionId } = parsed.data;

  // Verify media exists in catalog
  let genres: string[] = [];
  try {
    const media = await prisma.media.findUnique({
      where: { id: mediaId },
      select: {
        id: true,
        genres: { include: { genre: true } },
        moods: { include: { mood: true } },
      },
    });

    if (media) {
      genres = media.genres.map((g: { genre: { slug: string } }) => g.genre.slug);
    } else {
      const fallbackMedia = await getMediaById(mediaId);
      if (!fallbackMedia) {
        return NextResponse.json(
          { error: { code: "NOT_FOUND", message: "Media not found" } },
          { status: 404 }
        );
      }
      genres = fallbackMedia.genres;
    }
  } catch {
    const fallbackMedia = await getMediaById(mediaId);
    if (!fallbackMedia) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Media not found" } },
        { status: 404 }
      );
    }
    genres = fallbackMedia.genres;
  }

  const userId = await getUserId(req).catch(() => null);
  const sid = sessionId ?? req.headers.get("x-session-id") ?? "anonymous";

  // Record event
  try {
    await prisma.recommendationEvent.create({
      data: {
        userId: userId ?? undefined,
        sessionId: sid,
        mediaId,
        action,
      },
    });
  } catch {
    // Graceful fallback when DB is down locally
  }

  // Update behavioral memory for authenticated users on positive signals
  if (userId && (action === "saved" || action === "watched" || action === "rated")) {
    // Upsert genre preference memory
    if (genres.length > 0) {
      const existing = await prisma.memoryItem.findFirst({
        where: { userId, key: "preferred_genres", source: "BEHAVIORAL" },
      });

      const currentGenres: string[] = Array.isArray(existing?.value)
        ? (existing!.value as string[])
        : [];
      const merged = [...new Set([...currentGenres, ...genres])].slice(0, 10);

      if (existing) {
        await prisma.memoryItem.update({
          where: { id: existing.id },
          data: {
            value: merged,
            confidence: Math.min(0.7, (existing.confidence ?? 0.4) + 0.05),
            updatedAt: new Date(),
          },
        });
      } else {
        await prisma.memoryItem.create({
          data: {
            userId,
            key: "preferred_genres",
            value: merged,
            source: "BEHAVIORAL",
            confidence: 0.4,
            expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
          },
        });
      }
    }
  }

  // On "not_interested": lower confidence of matching memory
  if (userId && action === "not_interested") {
    if (genres.length > 0) {
      const memoryItems = await prisma.memoryItem.findMany({
        where: {
          userId,
          key: "preferred_genres",
          source: "BEHAVIORAL",
        },
      });
      for (const item of memoryItems) {
        await prisma.memoryItem.update({
          where: { id: item.id },
          data: {
            confidence: Math.max(0.1, (item.confidence ?? 0.4) * 0.7),
          },
        });
      }
    }
  }

  return NextResponse.json({ ok: true, action, mediaId });
}

