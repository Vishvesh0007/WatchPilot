import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getMediaList } from "@/modules/media/service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") || "";
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20", 10)));

  try {
    const where: any = {};
    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { originalTitle: { contains: q, mode: "insensitive" } },
      ];
    }

    const [items, total] = await Promise.all([
      db.media.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { updatedAt: "desc" },
        include: {
          genres: { include: { genre: true } },
          _count: { select: { availability: true } },
        },
      }),
      db.media.count({ where }),
    ]);

    if (items.length > 0) {
      return NextResponse.json({
        items: items.map((item) => ({
          id: item.id,
          title: item.title,
          originalTitle: item.originalTitle,
          type: item.type,
          releaseDate: item.releaseDate,
          rating: item.rating,
          posterUrl: item.posterUrl,
          hidden: item.hidden,
          lockedFields: (item.lockedFields as string[]) || [],
          genres: item.genres.map((g) => g.genre.name),
          availabilityCount: item._count.availability,
          updatedAt: item.updatedAt,
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      });
    }
  } catch {
    // Database query failed, fallback to fixtures
  }

  // Fallback using fixtures
  const result = await getMediaList({ page, limit: 100 });
  let filtered = result.items;
  if (q) {
    const lower = q.toLowerCase();
    filtered = filtered.filter(
      (m) =>
        m.title.toLowerCase().includes(lower) ||
        (m.originalTitle && m.originalTitle.toLowerCase().includes(lower))
    );
  }

  const pagedItems = filtered.slice((page - 1) * limit, page * limit);

  return NextResponse.json({
    items: pagedItems.map((item) => ({
      ...item,
      hidden: false,
      lockedFields: [],
      availabilityCount: item.availability?.length || 0,
      updatedAt: new Date().toISOString(),
    })),
    pagination: {
      page,
      limit,
      total: filtered.length,
      totalPages: Math.ceil(filtered.length / limit) || 1,
    },
  });
}
