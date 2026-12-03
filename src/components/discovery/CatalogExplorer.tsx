"use client";

import { useState, useEffect } from "react";
import { MediaListItem } from "@/modules/media/service";
import { MediaGrid } from "@/components/media/MediaGrid";
import { SortTabs } from "@/components/discovery/SortTabs";
import { FilterBar, ActiveFilters } from "@/components/discovery/FilterBar";
import { DiscoveryRail, TaxonomyItem } from "@/components/discovery/DiscoveryRail";
import { DensityToggle } from "@/components/ui/DensityToggle";
import { Pagination } from "@/components/ui/Pagination";
import { MediaCardSkeleton } from "@/components/ui/Skeleton";
import { Sparkles, X, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

interface CatalogExplorerProps {
  initialItems: MediaListItem[];
  initialPagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  genres: TaxonomyItem[];
  languages: TaxonomyItem[];
  moods?: TaxonomyItem[];
  fixedType?: string;
  fixedMood?: string;
  fixedLanguage?: string;
  title?: string;
}

export function CatalogExplorer({
  initialItems,
  initialPagination,
  genres,
  languages,
  moods = [],
  fixedType,
  fixedMood,
  fixedLanguage,
  title = "Explore Catalog",
}: CatalogExplorerProps) {
  const [items, setItems] = useState<MediaListItem[]>(initialItems);
  const [pagination, setPagination] = useState(initialPagination);
  const [sort, setSort] = useState<"trending" | "recent" | "viewed" | "random">("trending");
  const [filters, setFilters] = useState<ActiveFilters>(() => ({
    ...(fixedType ? { type: fixedType } : {}),
    ...(fixedMood ? { mood: fixedMood } : {}),
    ...(fixedLanguage ? { language: fixedLanguage } : {}),
  }));
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");
  const [isLoading, setIsLoading] = useState(false);
  const [surpriseItem, setSurpriseItem] = useState<MediaListItem | null>(null);

  // Load density from localStorage on mount
  useEffect(() => {
    const savedDensity = localStorage.getItem("wp_density");
    if (savedDensity === "compact" || savedDensity === "comfortable") {
      setDensity(savedDensity);
      document.body.setAttribute("data-density", savedDensity);
    } else {
      document.body.setAttribute("data-density", "comfortable");
    }
  }, []);

  const handleDensityChange = (newDensity: "comfortable" | "compact") => {
    setDensity(newDensity);
    localStorage.setItem("wp_density", newDensity);
    document.body.setAttribute("data-density", newDensity);
  };

  // Fetch updated catalog when filters, sort, or page changes
  const fetchItems = async (page: number, currentFilters: ActiveFilters, currentSort: string) => {
    setIsLoading(true);
    try {
      const queryParams = new URLSearchParams();
      queryParams.set("page", String(page));
      queryParams.set("limit", "24");
      queryParams.set("sort", currentSort);

      if (fixedType) {
        queryParams.set("type", fixedType);
      } else if (currentFilters.type) {
        queryParams.set("type", currentFilters.type);
      }

      if (currentFilters.genre) queryParams.set("genre", currentFilters.genre);
      if (fixedMood) {
        queryParams.set("mood", fixedMood);
      } else if (currentFilters.mood) {
        queryParams.set("mood", currentFilters.mood);
      }
      if (fixedLanguage) {
        queryParams.set("language", fixedLanguage);
      } else if (currentFilters.language) {
        queryParams.set("language", currentFilters.language);
      }
      if (currentFilters.languageKind) {
        queryParams.set("languageKind", currentFilters.languageKind);
      }
      if (currentFilters.year) queryParams.set("year", String(currentFilters.year));
      if (currentFilters.runtimeMax) queryParams.set("runtimeMax", String(currentFilters.runtimeMax));

      const res = await fetch(`/api/v1/media?${queryParams.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setPagination(data.pagination || { page: 1, limit: 24, total: 0, totalPages: 1 });
      }
    } catch {
      // In offline/fetch failure, keep current items
    } finally {
      setIsLoading(false);
    }
  };

  const handleSortChange = (newSort: "trending" | "recent" | "viewed" | "random") => {
    setSort(newSort);
    fetchItems(1, filters, newSort);
  };

  const handleFiltersChange = (newFilters: ActiveFilters) => {
    const merged: ActiveFilters = {
      ...newFilters,
      ...(fixedType ? { type: fixedType } : {}),
      ...(fixedMood ? { mood: fixedMood } : {}),
      ...(fixedLanguage ? { language: fixedLanguage } : {}),
    };
    setFilters(merged);
    fetchItems(1, merged, sort);
  };

  const handleGenreRailSelect = (genreSlug: string) => {
    const updated = {
      ...filters,
      genre: filters.genre === genreSlug ? undefined : genreSlug,
    };
    setFilters(updated);
    fetchItems(1, updated, sort);
  };

  const handleLanguageRailSelect = (langCode: string) => {
    const updated = {
      ...filters,
      language: filters.language === langCode ? undefined : langCode,
    };
    setFilters(updated);
    fetchItems(1, updated, sort);
  };

  const handlePageChange = (newPage: number) => {
    fetchItems(newPage, filters, sort);
    window.scrollTo({ top: 350, behavior: "smooth" });
  };

  const handleSurpriseMe = async () => {
    try {
      const queryParams = new URLSearchParams();
      if (fixedType) queryParams.set("type", fixedType);
      if (filters.genre) queryParams.set("genre", filters.genre);
      if (filters.mood) queryParams.set("mood", filters.mood);

      const res = await fetch(`/api/v1/surprise?${queryParams.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.media) {
          setSurpriseItem(data.media);
        }
      }
    } catch {
      if (items.length > 0) {
        const rand = items[Math.floor(Math.random() * items.length)];
        setSurpriseItem(rand);
      }
    }
  };

  return (
    <section aria-label="Catalog Browser" className="w-full flex flex-col gap-6">
      {/* Surprise Me Modal */}
      {surpriseItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md rounded-dialog border border-border bg-surface p-6 flex flex-col gap-4 shadow-2xl">
            <button
              onClick={() => setSurpriseItem(null)}
              aria-label="Close surprise recommendation"
              className="absolute top-4 right-4 p-1.5 rounded-ctl text-muted hover:text-text hover:bg-surface-2 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-accent text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Surprise Pick</span>
            </div>

            <div className="flex gap-4 items-start">
              {surpriseItem.posterUrl && (
                <div className="relative w-24 aspect-[2/3] rounded-poster overflow-hidden bg-surface-2 flex-shrink-0">
                  <Image
                    src={surpriseItem.posterUrl}
                    alt={`${surpriseItem.title} poster`}
                    fill
                    className="object-cover"
                  />
                </div>
              )}
              <div className="flex-1 flex flex-col gap-1.5">
                <h3 className="font-display font-bold text-lg text-text">
                  {surpriseItem.title}
                </h3>
                <span className="text-xs text-muted">
                  {surpriseItem.releaseDate
                    ? new Date(surpriseItem.releaseDate).getFullYear()
                    : null}{" "}
                  · {surpriseItem.type.replace("_", " ")}
                </span>
                <p className="text-xs text-muted line-clamp-3 mt-1 leading-relaxed">
                  {surpriseItem.synopsis || "An exceptional title handpicked from our catalog."}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => handleSurpriseMe()}
                className="px-3 py-1.5 rounded-ctl border border-border text-xs font-medium text-text hover:bg-surface-2 transition-colors"
              >
                Another surprise
              </button>
              <Link
                href={`/title/${surpriseItem.id}`}
                className="px-4 py-1.5 rounded-ctl bg-accent text-accent-ink text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity"
              >
                <span>Where to watch</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Layout: DiscoveryRail (left) + Grid View (right) */}
      <div className="flex flex-col lg:flex-row gap-6 sm:gap-8 items-start">
        {/* DiscoveryRail */}
        <DiscoveryRail
          genres={genres}
          languages={languages}
          moods={moods}
          activeGenre={filters.genre}
          activeLanguage={filters.language || fixedLanguage}
          activeMood={filters.mood || fixedMood}
          onGenreSelect={handleGenreRailSelect}
          onLanguageSelect={handleLanguageRailSelect}
        />

        {/* Content Column */}
        <div className="flex-1 w-full flex flex-col gap-5">
          {/* Controls Bar: Sort, Density, Count */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <h2 className="font-display font-bold text-lg text-text">{title}</h2>
              <span className="text-xs text-muted tabular-nums">
                ({pagination.total} titles)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <SortTabs
                currentSort={sort}
                onSortChange={handleSortChange}
                onSurpriseMe={handleSurpriseMe}
              />
              <DensityToggle density={density} onChange={handleDensityChange} />
            </div>
          </div>

          {/* Filter Bar Chips */}
          <FilterBar
            filters={filters}
            onChange={handleFiltersChange}
            availableGenres={genres.map((g) => ({ slug: g.slug || "", name: g.name || g.slug || "" }))}
            availableMoods={moods?.map((m) => ({ slug: m.slug || "", name: m.name || m.slug || "" }))}
            availableLanguages={languages.map((l) => ({
              slug: l.slug || l.code || "",
              code: l.code || l.slug || "",
              label: l.name || (l.code ? l.code.toUpperCase() : ""),
            }))}
          />

          {/* Catalog Grid or Loading Skeletons */}
          {isLoading ? (
            <div
              className={`grid w-full ${
                density === "compact"
                  ? "grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3"
                  : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"
              }`}
            >
              {Array.from({ length: 12 }).map((_, i) => (
                <MediaCardSkeleton key={i} />
              ))}
            </div>
          ) : (
            <MediaGrid items={items} density={density} />
          )}

          {/* Numbered Pagination */}
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={handlePageChange}
          />
        </div>
      </div>
    </section>
  );
}
