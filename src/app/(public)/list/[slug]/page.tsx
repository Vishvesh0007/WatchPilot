import { db } from "@/lib/db";
import { getMediaList } from "@/modules/media/service";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd, buildItemListJsonLd } from "@/components/seo/JsonLd";
import { constructSeoMetadata } from "@/lib/seo";
import { MediaCard } from "@/components/media/MediaCard";
import { Award, BookOpen } from "lucide-react";
import { notFound } from "next/navigation";

export const revalidate = 600; // 10 minutes ISR

interface ListPageProps {
  params: Promise<{ slug: string }>;
}

// Fallback seed landing pages for local development or when DB is offline
const fallbackLandingPages: Record<
  string,
  {
    slug: string;
    title: string;
    intro: string;
    seoTitle?: string;
    seoDescription?: string;
    published: boolean;
  }
> = {
  "best-anime-movies": {
    slug: "best-anime-movies",
    title: "Best Anime Movies of All Time",
    intro:
      "A curated, definitive collection of the most acclaimed, emotionally resonant Japanese animation features with verified legal streaming destinations.",
    seoTitle: "Best Anime Movies of All Time — Where to Watch Legally",
    seoDescription:
      "Discover the best anime movies of all time. Explore verified streaming, rental, and legal watch availability across all licensed providers.",
    published: true,
  },
  "mind-bending-masterpieces": {
    slug: "mind-bending-masterpieces",
    title: "Mind-Bending Masterpieces",
    intro:
      "Films and anime series that twist perception, dissect temporal paradoxes, and unravel metaphysical mysteries through extraordinary storytelling.",
    seoTitle: "Mind-Bending Masterpieces — Legal Watch Options",
    seoDescription:
      "Explore mind-bending movies and series that challenge reality with verified legal streaming links.",
    published: true,
  },
};

export async function generateMetadata({ params }: ListPageProps) {
  const { slug } = await params;

  let landingPage: any = null;
  try {
    landingPage = await db.landingPage.findUnique({
      where: { slug },
    });
  } catch {
    landingPage = fallbackLandingPages[slug] || null;
  }

  if (!landingPage || !landingPage.published) {
    return constructSeoMetadata({
      title: "Collection Not Found",
      description: "Curated collection not found or unpublished.",
      path: `/list/${slug}`,
      forceNoIndex: true,
    });
  }

  const catalogRes = await getMediaList({ limit: 24 }).catch(() => ({ items: [] }));
  const items = catalogRes.items || [];

  return constructSeoMetadata({
    title: landingPage.seoTitle || `${landingPage.title} — WatchPilot Curated`,
    description: landingPage.seoDescription || landingPage.intro,
    path: `/list/${slug}`,
    itemCount: items.length,
    intro: landingPage.intro,
  });
}

export default async function ListPage({ params }: ListPageProps) {
  const { slug } = await params;

  let landingPage: any = null;
  try {
    landingPage = await db.landingPage.findUnique({
      where: { slug },
    });
  } catch {
    landingPage = fallbackLandingPages[slug] || null;
  }

  if (!landingPage || !landingPage.published) {
    notFound();
  }

  // Load catalog items for this curated landing page
  const catalogRes = await getMediaList({ limit: 24 });
  const items = catalogRes.items || [];

  const itemListJsonLd = buildItemListJsonLd(
    landingPage.title,
    items.map((i) => ({
      id: i.id,
      title: i.title,
      image: i.posterUrl || i.backdropUrl,
    })),
    landingPage.intro
  );

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      <JsonLd data={itemListJsonLd} />

      <Breadcrumbs
        items={[
          { label: "Curated Lists", href: "/genres" },
          { label: landingPage.title },
        ]}
      />

      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-border pb-6">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Curated Editorial Collection
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-text">
          {landingPage.title}
        </h1>
        <div className="flex items-start gap-2.5 max-w-3xl text-sm text-muted bg-surface p-4 rounded-card border border-border mt-2">
          <BookOpen className="w-4 h-4 text-muted flex-shrink-0 mt-0.5" />
          <p className="leading-relaxed">{landingPage.intro}</p>
        </div>
      </div>

      {/* Catalog Grid */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Included Titles ({items.length})
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {items.map((item) => (
            <MediaCard key={item.id} media={item} />
          ))}
        </div>
      </div>
    </div>
  );
}
