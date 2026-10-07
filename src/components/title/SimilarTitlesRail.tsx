"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Sparkles, Film, Star } from "lucide-react";
import { MediaListItem } from "@/modules/media/service";

interface SimilarTitlesRailProps {
  items: MediaListItem[];
  title?: string;
}

export function SimilarTitlesRail({
  items,
  title = "More Like This",
}: SimilarTitlesRailProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const offset = direction === "left" ? -300 : 300;
      scrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  if (!items || items.length === 0) return null;

  return (
    <section aria-label="Similar Titles" className="w-full flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent" />
          <h2 className="font-display font-semibold text-base sm:text-lg text-text">
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => scroll("left")}
            aria-label="Scroll left"
            className="w-7 h-7 rounded-ctl border border-border bg-surface flex items-center justify-center text-muted hover:text-text hover:bg-surface-2 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => scroll("right")}
            aria-label="Scroll right"
            className="w-7 h-7 rounded-ctl border border-border bg-surface flex items-center justify-center text-muted hover:text-text hover:bg-surface-2 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-3 sm:gap-4 overflow-x-auto pb-2 scrollbar-none snap-x focus-visible:outline-accent"
        tabIndex={0}
      >
        {items.map((item) => (
          <Link
            key={item.id}
            href={`/title/${item.id}`}
            className="group flex-shrink-0 w-28 sm:w-36 flex flex-col gap-1.5 snap-start"
          >
            <div className="relative aspect-[2/3] w-full rounded-poster overflow-hidden bg-surface-2 border border-border transition-all duration-200 group-hover:border-accent">
              {item.posterUrl && !failedImages[item.id] ? (
                <Image
                  src={item.posterUrl}
                  alt={`${item.title} poster`}
                  fill
                  sizes="(max-width: 640px) 112px, 144px"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                  }
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-2 bg-gradient-to-t from-surface-3 via-surface-2 to-surface text-center">
                  <Film className="w-6 h-6 text-accent/40 mb-1" />
                  <span className="text-[10px] font-semibold text-text line-clamp-2 leading-tight">
                    {item.title}
                  </span>
                </div>
              )}

              {item.rating && (
                <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 px-1 py-0.5 rounded bg-bg/85 backdrop-blur-sm text-[10px] font-bold text-accent tabular-nums">
                  <Star className="w-2.5 h-2.5 fill-accent" />
                  <span>{item.rating.toFixed(1)}</span>
                </div>
              )}
            </div>

            <span className="text-xs font-medium text-text truncate group-hover:text-accent transition-colors">
              {item.title}
            </span>
            <span className="text-[10px] text-muted tabular-nums">
              {item.releaseDate ? new Date(item.releaseDate).getFullYear() : null}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
