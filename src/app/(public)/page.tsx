import { getMediaList, getTaxonomies, getHeroFeaturedMedia } from "@/modules/media/service";
import { HeroBanner } from "@/components/home/HeroBanner";
import { DecisionStrip } from "@/components/discovery/DecisionStrip";
import { TrendingStrip } from "@/components/discovery/TrendingStrip";
import { CatalogExplorer } from "@/components/discovery/CatalogExplorer";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [heroItems, trendingRes, catalogRes, taxonomies] = await Promise.all([
    getHeroFeaturedMedia(5),
    getMediaList({ sort: "trending", limit: 12 }),
    getMediaList({ sort: "trending", limit: 24 }),
    getTaxonomies(),
  ]);

  return (
    <div className="w-full flex flex-col">
      {/* Full-Width Cinematic Movie Hero Banner */}
      <HeroBanner items={heroItems} />

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-9 sm:gap-10">
        {/* Trending Strip */}
        <TrendingStrip items={trendingRes.items} />

        {/* Decision Strip */}
        <DecisionStrip
          candidates={catalogRes.items}
          moods={taxonomies.moods}
          languages={taxonomies.languages}
        />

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
    </div>
  );
}
