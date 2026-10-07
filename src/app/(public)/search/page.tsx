import { searchMedia, getTaxonomies } from "@/modules/media/service";
import { SearchCommand } from "@/components/ui/SearchCommand";
import { SearchResultsView } from "@/components/search/SearchResultsView";
import { Search as SearchIcon } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

interface SearchPageProps {
  searchParams: Promise<{
    q?: string;
    type?: string;
    page?: string;
  }>;
}

export async function generateMetadata({ searchParams }: SearchPageProps) {
  const { q } = await searchParams;
  return {
    title: q ? `Search: "${q}" — WatchPilot` : "Search Catalog — WatchPilot",
    description: "Search movies, series, and anime across legal streaming platforms.",
  };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q = "", type, page = "1" } = await searchParams;
  const pageNum = parseInt(page, 10) || 1;

  const [searchRes, taxonomies] = await Promise.all([
    searchMedia(q, {
      type: type as any,
      page: pageNum,
      limit: 24,
    }),
    getTaxonomies(),
  ]);

  const items = searchRes.items;
  const pagination = searchRes.pagination;

  const typeTabs = [
    { label: "All Formats", typeVal: undefined },
    { label: "Movies", typeVal: "MOVIE" },
    { label: "TV Series", typeVal: "TV_SERIES" },
    { label: "Anime", typeVal: "ANIME_MOVIE" },
  ];

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      {/* Search Header */}
      <div className="flex flex-col gap-4 border-b border-border pb-6">
        <div className="flex items-center gap-2">
          <SearchIcon className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Universal Search
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
              {q ? (
                <span>
                  Results for <span className="text-accent">&ldquo;{q}&rdquo;</span>
                </span>
              ) : (
                "Search the Catalog"
              )}
            </h1>
            <p className="text-xs sm:text-sm text-muted mt-1">
              Found {pagination.total} legal title{pagination.total === 1 ? "" : "s"}.
            </p>
          </div>

          <div className="w-full sm:w-80">
            <SearchCommand placeholder="Refine your search..." />
          </div>
        </div>

        {/* Type Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pt-2">
          {typeTabs.map((tab) => {
            const isSelected = type === tab.typeVal;
            const queryParams = new URLSearchParams();
            if (q) queryParams.set("q", q);
            if (tab.typeVal) queryParams.set("type", tab.typeVal);

            return (
              <Link
                key={tab.label}
                href={`/search?${queryParams.toString()}`}
                className={`px-3 py-1.5 rounded-chip text-xs font-medium border transition-colors whitespace-nowrap ${
                  isSelected
                    ? "bg-accent text-accent-ink border-accent font-semibold shadow-sm"
                    : "bg-surface text-text border-border hover:bg-surface-2"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Results View */}
      <SearchResultsView
        items={items}
        pagination={pagination}
        query={q}
        type={type}
        popularGenres={taxonomies.genres}
      />
    </div>
  );
}
