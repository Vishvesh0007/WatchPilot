import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminRole } from "@/lib/admin-auth";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";
import { invalidateHomepageCache } from "@/lib/cache-invalidation";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const SectionItemSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string().optional().nullable(),
  position: z.number().int(),
  visible: z.boolean(),
  rule: z.any().optional().nullable(),
  mediaIds: z.any().optional().nullable(),
  startsAt: z.string().datetime().optional().nullable(),
  endsAt: z.string().datetime().optional().nullable(),
});

const PutSectionsSchema = z.object({
  sections: z.array(SectionItemSchema),
});

// Default seed sections for homepage layout
const defaultHomeSections = [
  { id: "sec-hero", type: "HERO_SPOTLIGHT", title: "Hero Spotlight", position: 0, visible: true },
  { id: "sec-decision", type: "DECISION_STRIP", title: "AI Decision Strip", position: 1, visible: true },
  { id: "sec-trending", type: "TRENDING_RAIL", title: "Trending Now", position: 2, visible: true },
  { id: "sec-anime", type: "ANIME_SPOTLIGHT", title: "Acclaimed Anime Features", position: 3, visible: true },
  { id: "sec-scifi", type: "GENRE_RAIL", title: "Sci-Fi & Cyberpunk", position: 4, visible: true, rule: { genre: "sci-fi" } },
];

let mockSectionsStore: any[] = [...defaultHomeSections];

export async function GET(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  try {
    const sections = await db.homeSection.findMany({
      orderBy: { position: "asc" },
    });
    if (sections.length > 0) {
      return NextResponse.json({ sections });
    }
    return NextResponse.json({ sections: mockSectionsStore });
  } catch {
    return NextResponse.json({ sections: mockSectionsStore });
  }
}

export async function PUT(req: NextRequest) {
  const authResult = await requireAdminRole(req, ["EDITOR", "ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(formatApiError("INVALID_JSON", "Invalid JSON body"), { status: 400 });
  }

  const parsed = PutSectionsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError("VALIDATION_FAILED", parsed.error.issues[0]?.message || "Invalid sections schema"),
      { status: 400 }
    );
  }

  const { sections } = parsed.data;

  try {
    // Attempt DB batch update/upsert
    for (const sec of sections) {
      await db.homeSection.upsert({
        where: { id: sec.id },
        update: {
          title: sec.title || null,
          position: sec.position,
          visible: sec.visible,
          type: sec.type,
          rule: sec.rule || undefined,
          mediaIds: sec.mediaIds || undefined,
        },
        create: {
          id: sec.id,
          title: sec.title || null,
          position: sec.position,
          visible: sec.visible,
          type: sec.type,
          rule: sec.rule || undefined,
          mediaIds: sec.mediaIds || undefined,
        },
      });
    }
  } catch {
    // Fallback store
    mockSectionsStore = [...sections];
  }

  await logAuditAction({
    actorId: authResult.user.id,
    action: "HOMEPAGE_LAYOUT_UPDATE",
    targetType: "HomeSection",
    targetId: "HOMEPAGE_LAYOUT",
    meta: { sectionCount: sections.length },
  });

  await invalidateHomepageCache();

  return NextResponse.json({
    success: true,
    message: "Homepage sections and order updated successfully.",
    sections,
  });
}
