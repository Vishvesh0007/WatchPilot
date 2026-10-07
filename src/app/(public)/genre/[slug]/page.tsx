import { getMediaList, getTaxonomies } from "@/modules/media/service";
import { CatalogExplorer } from "@/components/discovery/CatalogExplorer";
import { Compass } from "lucide-react";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

interface GenrePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: GenrePageProps) {
  const { slug } = await params;
  const name = slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  return {
    title: `${name} — WatchPilot Discovery`,
    description: `Discover top rated ${name} movies and anime with legal streaming providers.`,
  };
}

export default async function GenrePage({ params }: GenrePageProps) {
  const { slug } = await params;
  if (!slug) notFound();

  const genreName = slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  const [catalogRes, taxonomies] = await Promise.all([
    getMediaList({ genre: slug, limit: 24 }),
    getTaxonomies(),
  ]);

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col gap-1.5 border-b border-border pb-5">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Genre Classification
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
          {genreName}
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Showing titles matching the {genreName} genre.
        </p>
      </div>

      <CatalogExplorer
        initialItems={catalogRes.items}
        initialPagination={catalogRes.pagination}
        genres={taxonomies.genres}
        languages={taxonomies.languages}
        moods={taxonomies.moods}
        title={`${genreName} Titles`}
      />
    </div>
  );
}
