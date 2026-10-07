import type { Metadata } from "next";
import { brand } from "@/config/brand";

export const MIN_QUALITY_GATE_TITLES = 8;
export const MIN_QUALITY_GATE_INTRO_LENGTH = 50;

/**
 * Builds an absolute canonical URL with strict pagination normalization.
 * Page 1 has no query parameters; page > 1 appends ?page=N.
 */
export function buildCanonicalUrl(path: string, page?: number): string {
  const base = brand.baseUrl.replace(/\/+$/, "");
  let cleanPath = path.startsWith("/") ? path : `/${path}`;
  if (cleanPath.length > 1 && cleanPath.endsWith("/")) {
    cleanPath = cleanPath.slice(0, -1);
  }

  // Remove existing ?page= query from path if present
  const [pathname] = cleanPath.split("?");

  if (page && page > 1) {
    return `${base}${pathname}?page=${page}`;
  }

  return `${base}${pathname}`;
}

export interface QualityGateParams {
  itemCount: number;
  intro?: string | null;
}

export interface QualityGateResult {
  isIndexable: boolean;
  reason?: string;
}

/**
 * Evaluates whether a discovery/landing page passes the thin-content quality gate.
 * Rule: >= 8 titles and a unique editorial intro (>= 50 chars).
 */
export function checkQualityGate({
  itemCount,
  intro,
}: QualityGateParams): QualityGateResult {
  if (itemCount < MIN_QUALITY_GATE_TITLES) {
    return {
      isIndexable: false,
      reason: `Thin content: contains ${itemCount} titles (minimum required: ${MIN_QUALITY_GATE_TITLES}).`,
    };
  }

  const cleanIntro = (intro || "").trim();
  if (cleanIntro.length < MIN_QUALITY_GATE_INTRO_LENGTH) {
    return {
      isIndexable: false,
      reason: `Thin intro: intro length is ${cleanIntro.length} characters (minimum required: ${MIN_QUALITY_GATE_INTRO_LENGTH}).`,
    };
  }

  // Guard against generic placeholder strings
  const lowerIntro = cleanIntro.toLowerCase();
  if (
    lowerIntro === "lorem ipsum dolor sit amet" ||
    lowerIntro.startsWith("showing titles matching") ||
    lowerIntro.startsWith("default description")
  ) {
    return {
      isIndexable: false,
      reason: "Thin content: editorial intro contains generic boilerplate.",
    };
  }

  return {
    isIndexable: true,
  };
}

export interface ConstructSeoMetadataOptions {
  title: string;
  description: string;
  path: string;
  page?: number;
  itemCount?: number;
  intro?: string | null;
  ogImage?: string | null;
  ogType?: "website" | "video.movie" | "video.tv_show" | "article";
  forceNoIndex?: boolean;
}

/**
 * Generates uniform Next.js Metadata honoring canonical URLs, Open Graph,
 * Twitter cards, and automated thin-content quality gates.
 */
export function constructSeoMetadata({
  title,
  description,
  path,
  page,
  itemCount,
  intro,
  ogImage,
  ogType = "website",
  forceNoIndex = false,
}: ConstructSeoMetadataOptions): Metadata {
  const canonicalUrl = buildCanonicalUrl(path, page);
  const formattedTitle = title.includes(brand.name)
    ? title
    : `${title} | ${brand.name}`;

  // Evaluate quality gate if itemCount is provided
  let isIndexable = !forceNoIndex;
  if (!forceNoIndex && typeof itemCount === "number") {
    const gate = checkQualityGate({ itemCount, intro });
    if (!gate.isIndexable) {
      isIndexable = false;
    }
  }

  const ogImages = ogImage
    ? [{ url: ogImage, width: 1200, height: 630, alt: title }]
    : [];

  return {
    title: formattedTitle,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: formattedTitle,
      description,
      url: canonicalUrl,
      siteName: brand.name,
      images: ogImages,
      type: ogType,
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: formattedTitle,
      description,
      images: ogImage ? [ogImage] : [],
    },
    robots: isIndexable
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-video-preview": -1,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        }
      : {
          index: false,
          follow: true,
          googleBot: {
            index: false,
            follow: true,
          },
        },
  };
}
