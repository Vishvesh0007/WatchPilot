import { getMediaList, getTaxonomies } from "@/modules/media/service";
import { getLanguageDisplayName } from "@/modules/media/language-helpers";
import { CatalogExplorer } from "@/components/discovery/CatalogExplorer";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd, buildItemListJsonLd } from "@/components/seo/JsonLd";
import { constructSeoMetadata } from "@/lib/seo";
import { Globe } from "lucide-react";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

interface LanguagePageProps {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({ params }: LanguagePageProps) {
  const { code } = await params;
  const langName = getLanguageDisplayName(code);

  const catalogRes = await getMediaList({ language: code, limit: 24 }).catch(() => ({
    items: [],
  }));

  const intro = `Discover top-rated ${langName} language movies, series, and anime with verified legal streaming options.`;

  return constructSeoMetadata({
    title: `${langName} Movies, Series & Anime`,
    description: `Browse movies, series, and anime available in ${langName} across verified legal providers.`,
    path: `/language/${code}`,
    itemCount: catalogRes.items.length,
    intro,
  });
}

export default async function LanguagePage({ params }: LanguagePageProps) {
  const { code } = await params;
  if (!code) notFound();

  const [catalogRes, taxonomies] = await Promise.all([
    getMediaList({ language: code, limit: 24 }),
    getTaxonomies(),
  ]);

  const lower = code.toLowerCase();
  const matchedLang = taxonomies.languages.find(
    (l) => l.slug.toLowerCase() === lower || l.code.toLowerCase() === lower
  );

  if (!matchedLang && catalogRes.items.length === 0) {
    notFound();
  }

  const langName = matchedLang?.name || getLanguageDisplayName(code);
  const fixedLanguage = matchedLang?.slug || lower;

  const intro = `Explore movies, series, and anime available in ${langName} across verified streaming providers.`;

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
          { label: "Languages", href: "/languages" },
          { label: langName },
        ]}
      />

      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-border pb-6">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Language &amp; Dubs
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
          {langName} Movies, Series &amp; Anime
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
        fixedLanguage={fixedLanguage}
        title={`${langName} Titles`}
      />
    </div>
  );
}
