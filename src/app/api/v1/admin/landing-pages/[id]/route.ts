import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/user-auth";
import { logAuditAction } from "@/lib/audit";
import { formatApiError } from "@/lib/validation";
import { checkQualityGate } from "@/lib/seo";
import { mockLandingPages } from "@/lib/landing-pages-store";

export const dynamic = "force-dynamic";

const UpdateLandingPageSchema = z.object({
  title: z.string().min(3).optional(),
  intro: z.string().optional(),
  seoTitle: z.string().optional().nullable(),
  seoDescription: z.string().optional().nullable(),
  published: z.boolean().optional(),
  itemCount: z.number().int().min(0).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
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

  const parsed = UpdateLandingPageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      formatApiError(
        "VALIDATION_FAILED",
        "Invalid update payload",
        parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
      ),
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Retrieve current record to merge state
  let current: any = null;
  try {
    current = await db.landingPage.findUnique({ where: { id } });
  } catch {
    current = mockLandingPages.get(id) || null;
  }

  if (!current) {
    return NextResponse.json(
      formatApiError("NOT_FOUND", "Landing page not found"),
      { status: 404 }
    );
  }

  const nextPublished = typeof data.published === "boolean" ? data.published : current.published;
  const nextIntro = data.intro !== undefined ? data.intro : current.intro;
  const nextItemCount = data.itemCount !== undefined ? data.itemCount : (current.itemCount || 0);

  // QUALITY GATE: If published or becoming published, verify minimum depth
  if (nextPublished) {
    const gate = checkQualityGate({
      itemCount: nextItemCount,
      intro: nextIntro,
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
    const updated = await db.landingPage.update({
      where: { id },
      data: {
        title: data.title,
        intro: data.intro,
        seoTitle: data.seoTitle,
        seoDescription: data.seoDescription,
        published: data.published,
      },
    });

    await logAuditAction({
      actorId: user.email,
      action: "UPDATE",
      targetType: "LandingPage",
      targetId: id,
      meta: { changes: data },
    }).catch(() => null);

    return NextResponse.json({ page: updated });
  } catch {
    const updated = {
      ...current,
      ...data,
      updatedAt: new Date().toISOString(),
    };
    mockLandingPages.set(id, updated);
    return NextResponse.json({ page: updated });
  }
}
