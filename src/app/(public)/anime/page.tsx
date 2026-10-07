import { getMediaList, getTaxonomies } from "@/modules/media/service";
import { CatalogExplorer } from "@/components/discovery/CatalogExplorer";
import { Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Anime — WatchPilot",
  description: "Explore Japanese animation films and series with verified legal streaming sources.",
};

export default async function AnimePage() {
  const [catalogRes, taxonomies] = await Promise.all([
    getMediaList({ type: "ANIME_MOVIE", limit: 24 }),
    getTaxonomies(),
  ]);

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col gap-1.5 border-b border-border pb-5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Animation & Anime
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
          Anime Discovery
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Acclaimed anime features and series with verified audio tracks, sub/dub options, and
          licensed streaming destinations.
        </p>
      </div>

      <CatalogExplorer
        initialItems={catalogRes.items}
        initialPagination={catalogRes.pagination}
        genres={taxonomies.genres}
        languages={taxonomies.languages}
        moods={taxonomies.moods}
        fixedType="ANIME_MOVIE"
        title="Anime Titles"
      />
    </div>
  );
}
