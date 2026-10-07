"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Flame } from "lucide-react";
import { MediaListItem } from "@/modules/media/service";

interface TrendingStripProps {
  items: MediaListItem[];
}

export function TrendingStrip({ items }: TrendingStripProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const offset = direction === "left" ? -300 : 300;
      scrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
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
                <div className="w-full h-full flex flex-col justify-end p-2 bg-gradient-to-t from-surface-3 via-surface-2 to-surface">
                  <span className="text-[10px] font-semibold text-text line-clamp-2 leading-tight">
                    {item.title}
                  </span>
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
