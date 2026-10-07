import { getMediaList, getTaxonomies } from "@/modules/media/service";
import { CatalogExplorer } from "@/components/discovery/CatalogExplorer";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd, buildItemListJsonLd } from "@/components/seo/JsonLd";
import { constructSeoMetadata } from "@/lib/seo";
import { Calendar } from "lucide-react";
import { notFound } from "next/navigation";

export const revalidate = 1800; // 30 minutes ISR

interface YearPageProps {
  params: Promise<{ year: string }>;
}

export async function generateMetadata({ params }: YearPageProps) {
  const { year } = await params;
  const numYear = parseInt(year, 10);
  if (isNaN(numYear) || numYear < 1900 || numYear > 2100) {
    return constructSeoMetadata({
      title: "Invalid Year",
      description: "Invalid year parameter.",
      path: `/year/${year}`,
      forceNoIndex: true,
    });
  }

  const catalogRes = await getMediaList({ year: numYear, limit: 24 }).catch(() => ({
    items: [],
  }));

  const intro = `Discover top-rated movies and anime released in ${year}. Explore verified streaming platforms, cast listings, and legal viewing options.`;

  return constructSeoMetadata({
    title: `Best Movies & Anime of ${year}`,
    description: `Browse movies and anime released in ${year} with verified legal streaming links.`,
    path: `/year/${year}`,
    itemCount: catalogRes.items.length,
    intro,
  });
}

export default async function YearPage({ params }: YearPageProps) {
  const { year } = await params;
  const numYear = parseInt(year, 10);
  if (isNaN(numYear) || numYear < 1900 || numYear > 2100) notFound();

  const [catalogRes, taxonomies] = await Promise.all([
    getMediaList({ year: numYear, limit: 24 }),
    getTaxonomies(),
  ]);

  const intro = `Explore movies and anime released in ${year} with verified legal watch destinations.`;

  const itemListJsonLd = buildItemListJsonLd(
    `Movies and Anime of ${year}`,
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
          { label: "Year Discovery", href: "/movies" },
          { label: `${year}` },
        ]}
      />

      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-border pb-6">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Release Window
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
          Released in {year}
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
        title={`Titles from ${year}`}
      />
    </div>
  );
}
