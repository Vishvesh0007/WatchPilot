"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { MediaListItem } from "@/modules/media/service";
import { MediaGrid } from "@/components/media/MediaGrid";
import { Pagination } from "@/components/ui/Pagination";
import { Search as SearchIcon } from "lucide-react";
import Link from "next/link";

interface SearchResultsViewProps {
  items: MediaListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  query: string;
  type?: string;
  popularGenres?: { slug: string; name: string }[];
}

export function SearchResultsView({
  items,
  pagination,
  query,
  type,
  popularGenres = [],
}: SearchResultsViewProps) {
  const router = useRouter();

  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (type) params.set("type", type);
    params.set("page", String(newPage));
    router.push(`/search?${params.toString()}`);
  };

  if (items.length === 0) {
    return (
      <div className="w-full py-20 flex flex-col items-center justify-center text-center gap-3 border border-dashed border-border rounded-dialog bg-surface/30">
        <SearchIcon className="w-8 h-8 text-muted" />
        <div className="flex flex-col gap-1">
          <p className="text-base font-semibold text-text">No matches found</p>
          <p className="text-xs text-muted max-w-sm">
            We couldn&apos;t find any verified lawful titles matching &ldquo;{query}&rdquo;. Try
            checking for typos or searching by alternate title.
          </p>
        </div>
        {popularGenres.length > 0 && (
          <div className="flex flex-wrap gap-1.5 justify-center mt-3 max-w-md">
            <span className="text-xs text-muted w-full mb-1">Try popular genres:</span>
            {popularGenres.slice(0, 5).map((g) => (
              <Link
                key={g.slug}
                href={`/genre/${g.slug}`}
                className="px-2.5 py-1 rounded-chip text-xs bg-surface-2 border border-border text-text hover:border-accent"
              >
                {g.name}
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <MediaGrid items={items} density="comfortable" />
      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        onPageChange={handlePageChange}
      />
    </div>
  );
}
