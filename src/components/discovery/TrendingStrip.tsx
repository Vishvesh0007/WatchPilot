"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Flame } from "lucide-react";
import { MediaListItem } from "@/modules/media/service";
import { MediaCard } from "@/components/media/MediaCard";

interface TrendingStripProps {
  items: MediaListItem[];
}

export function TrendingStrip({ items }: TrendingStripProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateScrollButtons = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener("resize", updateScrollButtons);
    return () => window.removeEventListener("resize", updateScrollButtons);
  }, [updateScrollButtons, items.length]);

  const scroll = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(420, Math.floor(el.clientWidth * 0.7));
    el.scrollBy({ left: direction === "left" ? -step : step, behavior: "smooth" });
  };

  if (!items.length) return null;

  return (
    <section aria-label="Trending Strip" className="flex flex-col gap-3 w-full">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-warning" />
          <h2 className="font-display font-semibold text-base sm:text-lg text-text">
            Trending This Week
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scroll("left")}
            disabled={!canScrollLeft}
            aria-label="Scroll left"
            className="w-8 h-8 rounded-full border border-border bg-surface flex items-center justify-center text-muted hover:text-accent hover:border-accent/50 hover:bg-surface-2 transition-colors disabled:opacity-35 disabled:pointer-events-none"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll("right")}
            disabled={!canScrollRight}
            aria-label="Scroll right"
            className="w-8 h-8 rounded-full border border-border bg-surface flex items-center justify-center text-muted hover:text-accent hover:border-accent/50 hover:bg-surface-2 transition-colors disabled:opacity-35 disabled:pointer-events-none"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={updateScrollButtons}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            scroll("left");
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            scroll("right");
          }
        }}
        className="flex flex-nowrap gap-3.5 sm:gap-4 overflow-x-auto py-1.5 px-1 scrollbar-none snap-x snap-mandatory focus-visible:outline-accent"
        tabIndex={0}
      >
        {items.map((item) => (
          <div key={item.id} className="flex-shrink-0 w-40 sm:w-44 md:w-48 snap-start">
            <MediaCard media={item} variant="trending" />
          </div>
        ))}
      </div>
    </section>
  );
}
