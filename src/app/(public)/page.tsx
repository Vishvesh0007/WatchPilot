import { getMediaList, getTaxonomies, getCatalogCounts } from "@/modules/media/service";
import { DecisionStrip } from "@/components/discovery/DecisionStrip";
import { TrendingStrip } from "@/components/discovery/TrendingStrip";
import { CatalogExplorer } from "@/components/discovery/CatalogExplorer";
import { Film, Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [counts, trendingRes, catalogRes, taxonomies] = await Promise.all([
    getCatalogCounts(),
    getMediaList({ sort: "trending", limit: 12 }),
    getMediaList({ sort: "trending", limit: 24 }),
    getTaxonomies(),
  ]);

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-10">
      {/* Page Header with Live Counts */}
      <section
        aria-label="Welcome and catalog status"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6"
      >
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <span className="p-1 rounded-ctl bg-accent/15 text-accent">
              <Film className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-accent">
              Lawful Discovery Engine
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
            Find what to watch, legally.
          </h1>
          <p className="text-xs sm:text-sm text-muted max-w-xl">
            Streamlined movie and anime discovery. Verified legal availability, direct playback
            pages, zero piracy links.
          </p>
        </div>

        {/* Live Counts Badge */}
        <div className="flex items-center gap-4 p-3 rounded-card border border-border bg-surface text-xs self-start sm:self-auto shadow-sm">
          <div className="flex flex-col">
            <span className="font-display font-bold text-base sm:text-lg text-text tabular-nums">
              {counts.total}
            </span>
            <span className="text-[11px] text-muted">Verified Titles</span>
          </div>
          <div className="w-px h-8 bg-border" />
          <div className="flex flex-col">
            <span className="font-display font-bold text-base sm:text-lg text-accent tabular-nums flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>+{counts.addedThisWeek}</span>
            </span>
            <span className="text-[11px] text-muted">Added This Week</span>
          </div>
        </div>
      </section>

      {/* Decision Strip */}
      <DecisionStrip candidates={catalogRes.items} />

      {/* Trending Strip */}
      <TrendingStrip items={trendingRes.items} />

      {/* Main Catalog Explorer (DiscoveryRail + Grid + Sort + Density + Filters) */}
      <CatalogExplorer
        initialItems={catalogRes.items}
        initialPagination={catalogRes.pagination}
        genres={taxonomies.genres}
        languages={taxonomies.languages}
        moods={taxonomies.moods}
        title="All Catalog Titles"
      />
    </div>
  );
}
