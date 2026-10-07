import { getMediaList, getTaxonomies } from "@/modules/media/service";
import { CatalogExplorer } from "@/components/discovery/CatalogExplorer";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd, buildItemListJsonLd } from "@/components/seo/JsonLd";
import { constructSeoMetadata } from "@/lib/seo";
import { Globe } from "lucide-react";
import { notFound } from "next/navigation";

export const revalidate = 1800; // 30 minutes ISR

interface LanguagePageProps {
  params: Promise<{ code: string }>;
}

const languageNames: Record<string, string> = {
  ja: "Japanese",
  en: "English",
  hi: "Hindi",
  ko: "Korean",
  fr: "French",
  es: "Spanish",
};

export async function generateMetadata({ params }: LanguagePageProps) {
  const { code } = await params;
  const langName = languageNames[code.toLowerCase()] || code.toUpperCase();

  const catalogRes = await getMediaList({ language: code, limit: 24 }).catch(() => ({
    items: [],
  }));

  const intro = `Discover top-rated ${langName} language movies and anime with verified legal streaming options and audio dub tracks.`;

  return constructSeoMetadata({
    title: `${langName} Audio & Subbed Movies & Anime`,
    description: `Browse movies and anime available in ${langName} with verified legal streaming providers.`,
    path: `/language/${code}`,
    itemCount: catalogRes.items.length,
    intro,
  });
}

export default async function LanguagePage({ params }: LanguagePageProps) {
  const { code } = await params;
  const langName = languageNames[code.toLowerCase()] || code.toUpperCase();

  const [catalogRes, taxonomies] = await Promise.all([
    getMediaList({ language: code, limit: 24 }),
    getTaxonomies(),
  ]);

  if (!catalogRes.items || catalogRes.items.length === 0) {
    notFound();
  }

  const intro = `Explore movies and anime available in ${langName} across verified streaming providers.`;

  const itemListJsonLd = buildItemListJsonLd(
    `${langName} Titles`,
    catalogRes.items.map((i) => ({
      id: i.id,
      title: i.title,
      image: i.posterUrl || i.backdropUrl,
    })),
    intro
  );

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      <JsonLd data={itemListJsonLd} />

      <Breadcrumbs
        items={[
          { label: "Language Discovery", href: "/movies" },
          { label: `${langName}` },
        ]}
      />

      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-border pb-6">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Language & Dubs
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
          {langName} Movies & Anime
        </h1>
        <p className="text-xs sm:text-sm text-muted max-w-3xl leading-relaxed">
          {intro}
        </p>
      </div>

      <CatalogExplorer
        initialItems={catalogRes.items}
        initialPagination={catalogRes.pagination}
        genres={taxonomies.genres}
        languages={taxonomies.languages}
        moods={taxonomies.moods}
        title={`${langName} Titles`}
      />
    </div>
  );
}
