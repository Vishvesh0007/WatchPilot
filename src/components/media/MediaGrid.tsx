"use client";

import { MediaListItem } from "@/modules/media/service";
import { MediaCard } from "./MediaCard";
import { cn } from "@/lib/utils";

interface MediaGridProps {
  items: MediaListItem[];
  density?: "comfortable" | "compact";
  emptyMessage?: string;
}

export function MediaGrid({
  items,
  density = "comfortable",
  emptyMessage = "No titles match the selected criteria.",
}: MediaGridProps) {
  if (!items.length) {
    return (
      <div className="w-full py-16 flex flex-col items-center justify-center text-center gap-2 border border-dashed border-border rounded-dialog bg-surface/30">
        <p className="text-sm font-medium text-text">{emptyMessage}</p>
        <p className="text-xs text-muted">Try adjusting your filters or search terms.</p>
      </div>
    );
  }

  const isCompact = density === "compact";

  return (
    <div
      className={cn(
        "grid w-full transition-all duration-200",
        isCompact
          ? "grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-3 sm:gap-3.5"
          : "grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4 sm:gap-5"
      )}
    >
      {items.map((media) => (
        <MediaCard key={media.id} media={media} density={density} />
      ))}
    </div>
  );
}
