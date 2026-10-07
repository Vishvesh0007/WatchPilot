import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { logAuditAction } from "@/lib/audit";
import { formatApiError } from "@/lib/validation";
import { checkQualityGate } from "@/lib/seo";

export const dynamic = "force-dynamic";

// In-memory fallback store for local development when DB is offline
export const mockLandingPages = new Map<string, any>([
  [
    "lp-1",
    {
      id: "lp-1",
      slug: "best-anime-movies",
      title: "Best Anime Movies of All Time",
      intro:
        "A curated, definitive collection of the most acclaimed, emotionally resonant Japanese animation features with verified legal streaming destinations.",
      seoTitle: "Best Anime Movies of All Time — Where to Watch Legally",
      seoDescription: "Discover the best anime movies of all time.",
      published: true,
      itemCount: 9,
      updatedAt: new Date().toISOString(),
    },
  ],
]);

const LandingPageSchema = z.object({
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
  title: z.string().min(3),
  intro: z.string(),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  published: z.boolean().default(false),
  itemCount: z.number().int().min(0).default(0),
});

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user || (user.role !== "ADMIN" && user.role !== "EDITOR")) {
    return NextResponse.json(
      formatApiError("FORBIDDEN", "Admin or Editor privileges required."),
      { status: 403 }
    );
  }

  try {
    const pages = await db.landingPage.findMany({
      orderBy: { updatedAt: "desc" },
    });
    return NextResponse.json({ pages });
  } catch {
    return NextResponse.json({ pages: Array.from(mockLandingPages.values()) });
  }
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user || (user.role !== "ADMIN" && user.role !== "EDITOR")) {
    return NextResponse.json(
      formatApiError("FORBIDDEN", "Admin or Editor privileges required."),
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      formatApiError("INVALID_JSON", "Request body must be valid JSON"),
      { status: 400 }
    );
  }

  const parsed = LandingPageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError(
        "VALIDATION_FAILED",
        "Invalid landing page data",
        parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
      ),
      { status: 400 }
    );
  }

  const data = parsed.data;

  // QUALITY GATE: If attempting to publish, must pass thin-content rules
  if (data.published) {
    const gate = checkQualityGate({
      itemCount: data.itemCount,
      intro: data.intro,
    });

    if (!gate.isIndexable) {
      return NextResponse.json(
        formatApiError(
          "THIN_CONTENT_GATE",
          `Cannot publish thin landing page: ${gate.reason || "Requires >= 8 titles and unique intro (min 50 chars)."}`
        ),
        { status: 422 }
      );
    }
  }

  try {
    const created = await db.landingPage.create({
      data: {
        slug: data.slug,
        title: data.title,
        intro: data.intro,
        seoTitle: data.seoTitle,
        seoDescription: data.seoDescription,
        published: data.published,
      },
    });

    await logAuditAction({
      actorId: user.email,
      action: "CREATE",
      targetType: "LandingPage",
      targetId: created.id,
      meta: { slug: created.slug, published: created.published },
    }).catch(() => null);

    return NextResponse.json({ page: created }, { status: 201 });
  } catch {
    const id = `lp-${Date.now()}`;
    const newPage = { id, ...data, updatedAt: new Date().toISOString() };
    mockLandingPages.set(id, newPage);
    return NextResponse.json({ page: newPage }, { status: 201 });
  }
}
