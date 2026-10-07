import { getMediaList, getTaxonomies } from "@/modules/media/service";
import { CatalogExplorer } from "@/components/discovery/CatalogExplorer";
import { Tv } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Series — WatchPilot",
  description: "Browse television series and episodic storytelling with legal streaming links.",
};

export default async function SeriesPage() {
  const [catalogRes, taxonomies] = await Promise.all([
    getMediaList({ type: "TV_SERIES", limit: 24 }),
    getTaxonomies(),
  ]);

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col gap-1.5 border-b border-border pb-5">
        <div className="flex items-center gap-2">
          <Tv className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Television Catalog
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
          TV Series
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Stream binge-worthy seasons and shows across verified legal streaming platforms.
        </p>
      </div>

      <CatalogExplorer
        initialItems={catalogRes.items}
        initialPagination={catalogRes.pagination}
        genres={taxonomies.genres}
        languages={taxonomies.languages}
        moods={taxonomies.moods}
        fixedType="TV_SERIES"
        title="All TV Series"
      />
    </div>
  );
}
