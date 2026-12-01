import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cache } from "@/lib/cache";
import { CACHE_TTLS } from "@/lib/cache-config";
import { getUserId } from "@/lib/user-auth";
import { getMediaList } from "@/modules/media/service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const region = searchParams.get("region") || "IN";

  // Check auth
  const userId = await getUserId(req).catch(() => null);

  // 1. Trending rail
  const trending = await getMediaList({
    sort: "trending",
    limit: 10,
    region,
  });

  // 2. Latest rail
  const latest = await getMediaList({
    sort: "recent",
    limit: 10,
    region,
  });

  // 3. Personalized rail (from user memory / ratings if authenticated)
  let personalizedGenre: string | undefined;
  if (userId) {
    const prefCacheKey = `user:rec:pref:${userId}`;
    const cachedPref = await cache.get<{ genre: string | null }>(prefCacheKey);
    if (cachedPref !== null) {
      personalizedGenre = cachedPref.genre ?? undefined;
    } else {
      try {
        const memory = await db.memoryItem.findFirst({
          where: {
            userId,
            key: "preferred_genres",
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          orderBy: { confidence: "desc" },
        });

        if (memory && Array.isArray(memory.value) && memory.value.length > 0) {
          personalizedGenre = memory.value[0] as string;
        }
        await cache.set(
          prefCacheKey,
          { genre: personalizedGenre ?? null },
          CACHE_TTLS.RECOMMENDATIONS
        );
      } catch {
        // Ignore DB unavailability for personalization
      }
    }
  }

  const personalized = await getMediaList({
    genre: personalizedGenre,
    limit: 10,
    region,
  });

  // 4. Mood rail (emotional / feel-good)
  const moodPicks = await getMediaList({
    mood: "emotional",
    limit: 10,
    region,
  });

  return NextResponse.json({
    rails: [
      {
        id: "personalized",
        title: personalizedGenre
          ? `Recommended For You (${personalizedGenre})`
          : "Curated For You",
        items: personalized.items,
      },
      {
        id: "trending",
        title: "Trending This Week",
        items: trending.items,
      },
      {
        id: "latest",
        title: "Recently Released",
        items: latest.items,
      },
      {
        id: "mood",
        title: "Emotional & Heartfelt Stories",
        items: moodPicks.items,
      },
    ],
  });
}
