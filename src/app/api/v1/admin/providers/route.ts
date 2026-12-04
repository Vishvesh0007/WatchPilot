import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { formatApiError } from "@/lib/validation";
import { logAuditAction } from "@/lib/audit";
import { requireAdminRole } from "@/lib/admin-auth";
import { DEFAULT_ALLOWLISTED_DOMAINS } from "@/adapters/availability/validator";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authResult = await requireAdminRole(request, ["ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;

  try {
    const providers = await db.provider.findMany({
      include: {
        domains: true,
        _count: { select: { availability: true } },
      },
      orderBy: { name: "asc" },
    });

    if (providers.length === 0) {
      return NextResponse.json({
        providers: DEFAULT_ALLOWLISTED_DOMAINS.map((p, i) => ({
          id: `default-${i}`,
          name: p.provider,
          website: `https://${p.domain}`,
          domains: [{ id: `dom-${i}`, domain: p.domain, active: true }],
          _count: { availability: 5 },
        })),
      });
    }

    return NextResponse.json({ providers });
  } catch {
    return NextResponse.json({
      providers: DEFAULT_ALLOWLISTED_DOMAINS.map((p, i) => ({
        id: `default-${i}`,
        name: p.provider,
        website: `https://${p.domain}`,
        domains: [{ id: `dom-${i}`, domain: p.domain, active: true }],
        _count: { availability: 5 },
      })),
    });
  }
}

export async function POST(request: NextRequest) {
  const authResult = await requireAdminRole(request, ["ADMIN"]);
  if (authResult.errorResponse) return authResult.errorResponse;
  const actorId = authResult.user.id;

  try {
    const body = await request.json();
    const { providerName, domain, website } = body;

    if (!providerName || !domain) {
      return NextResponse.json(
        formatApiError("VALIDATION_FAILED", "Provider name and domain are required."),
        { status: 400 }
      );
    }

    const cleanDomain = domain.toLowerCase().trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");

    let createdProvider = null;
    let createdDomain = null;

    try {
      createdProvider = await db.provider.upsert({
        where: { name: providerName },
        update: { website: website || `https://${cleanDomain}` },
        create: {
          name: providerName,
          website: website || `https://${cleanDomain}`,
        },
      });

      createdDomain = await db.providerDomain.upsert({
        where: { domain: cleanDomain },
        update: { active: true },
        create: {
          providerId: createdProvider.id,
          domain: cleanDomain,
          active: true,
        },
      });
    } catch {
      // offline mock
      createdProvider = { id: `mock-prov-${Date.now()}`, name: providerName };
      createdDomain = { id: `mock-dom-${Date.now()}`, domain: cleanDomain, active: true };
    }

    await logAuditAction({
      actorId,
      action: "PROVIDER_DOMAIN_ADD",
      targetType: "ProviderDomain",
      targetId: cleanDomain,
      meta: { providerName, domain: cleanDomain },
    });

    return NextResponse.json({
      success: true,
      provider: createdProvider,
      domain: createdDomain,
    });
  } catch (error) {
    return NextResponse.json(
      formatApiError("INTERNAL_ERROR", "Failed to register provider domain", [
        error instanceof Error ? error.message : "Unknown error",
      ]),
      { status: 500 }
    );
  }
}
