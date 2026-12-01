"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Info, Play, Star } from "lucide-react";
import type { MediaListItem } from "@/modules/media/service";
import { WatchlistButton } from "@/components/user/WatchlistButton";
import { cn } from "@/lib/utils";

interface HeroBannerProps {
  items: MediaListItem[];
}

function formatContentTypeLabel(type: string): string {
  switch (type) {
    case "MOVIE":
      return "Movie";
    case "ANIME_MOVIE":
      return "Anime Movie";
    case "TV_SERIES":
      return "Series";
    case "ANIME_SERIES":
      return "Anime Series";
    case "TV_SHOW":
      return "TV Show";
    case "SPECIAL":
      return "Special";
    default:
      return type.replace(/_/g, " ");
  }
}

function getSafeWatchNowUrl(item: MediaListItem): string | null {
  if (item.type !== "MOVIE" || !item.watchNowLink) return null;
  try {
    const parsed = new URL(item.watchNowLink);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? item.watchNowLink
      : null;
  } catch {
    return null;
  }
}

export function HeroBanner({ items }: HeroBannerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [failedBackdrops, setFailedBackdrops] = useState<Record<string, boolean>>({});
  const [failedPosters, setFailedPosters] = useState<Record<string, boolean>>({});

  const slideCount = items.length;
  const safeIndex = slideCount > 0 ? activeIndex % slideCount : 0;
  const activeItem = slideCount > 0 ? items[safeIndex] : null;

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);

    const onChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (slideCount <= 1 || isPaused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [slideCount, isPaused, prefersReducedMotion]);

  const goToSlide = useCallback(
    (index: number) => {
      if (slideCount <= 1) return;
      setIsPaused(true);
      setActiveIndex(((index % slideCount) + slideCount) % slideCount);
    },
    [slideCount]
  );

  const goPrev = useCallback(() => {
    goToSlide(safeIndex - 1);
  }, [goToSlide, safeIndex]);

  const goNext = useCallback(() => {
    goToSlide(safeIndex + 1);
  }, [goToSlide, safeIndex]);

  const releaseYear = useMemo(() => {
    if (!activeItem?.releaseDate) return null;
    const parsed = new Date(activeItem.releaseDate);
    return Number.isNaN(parsed.getTime()) ? null : parsed.getFullYear();
  }, [activeItem?.releaseDate]);

  if (!activeItem) return null;

  const hasBackdrop =
    Boolean(activeItem.backdropUrl) && !failedBackdrops[activeItem.id];
  const hasPoster =
    Boolean(activeItem.posterUrl) && !failedPosters[activeItem.id];

  const safeWatchNowLink = getSafeWatchNowUrl(activeItem);
  const typeLabel = formatContentTypeLabel(activeItem.type);
  const primaryGenre = activeItem.genres[0] ?? null;
  const formattedRating =
    typeof activeItem.rating === "number" && activeItem.rating > 0
      ? activeItem.rating.toFixed(1)
      : null;

  return (
    <section
      aria-label="Featured spotlight"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onKeyDown={(e) => {
        if (slideCount <= 1) return;
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          goPrev();
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          goNext();
        }
      }}
      className="relative w-full min-h-[460px] sm:min-h-[520px] md:min-h-[580px] lg:min-h-[620px] overflow-hidden bg-[#090C11] text-white flex items-end"
    >
      {/* Background visual layer (active slide only to avoid loading all backdrops) */}
      <div className="absolute inset-0 z-0 select-none overflow-hidden bg-[#090C11]">
        {hasBackdrop ? (
          <Image
            key={`backdrop-${activeItem.id}`}
            src={activeItem.backdropUrl!}
            alt={`${activeItem.title} backdrop`}
            fill
            priority
            sizes="100vw"
            className="object-cover object-[center_22%] transition-opacity duration-500"
            onError={() =>
              setFailedBackdrops((prev) => ({ ...prev, [activeItem.id]: true }))
            }
          />
        ) : hasPoster ? (
          <>
            <Image
              key={`poster-bg-${activeItem.id}`}
              src={activeItem.posterUrl!}
              alt=""
              aria-hidden="true"
              fill
              priority
              sizes="100vw"
              className="object-cover object-center blur-2xl scale-110 opacity-35"
              onError={() =>
                setFailedPosters((prev) => ({ ...prev, [activeItem.id]: true }))
              }
            />
            <div className="hidden sm:block absolute right-8 lg:right-16 top-1/2 -translate-y-1/2 w-52 md:w-64 aspect-[2/3] rounded-poster overflow-hidden border border-white/15 shadow-2xl opacity-90">
              <Image
                key={`poster-fg-${activeItem.id}`}
                src={activeItem.posterUrl!}
                alt={`${activeItem.title} poster`}
                fill
                priority
                sizes="(max-width: 1024px) 208px, 256px"
                className="object-cover"
                onError={() =>
                  setFailedPosters((prev) => ({ ...prev, [activeItem.id]: true }))
                }
              />
            </div>
          </>
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#1B2333] via-[#101520] to-[#090C11]" />
        )}

        {/* Cinematic dark gradient scrims for crisp contrast & bottom blend */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#090C11]/95 via-[#090C11]/70 sm:via-[#090C11]/55 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-[#090C11]/45 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#090C11]/35 via-transparent to-transparent" />
      </div>

      {/* Foreground lower-left movie content */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-8 sm:pb-10 lg:pb-12">
        <div className="max-w-2xl flex flex-col gap-3 sm:gap-4">
          {/* Metadata row */}
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-white/75">
            {releaseYear && <span className="tabular-nums">{releaseYear}</span>}
            {releaseYear && <span aria-hidden="true" className="text-white/40">&bull;</span>}
            <span className="uppercase tracking-wider text-white/85">{typeLabel}</span>
            {primaryGenre && (
              <>
                <span aria-hidden="true" className="text-white/40">&bull;</span>
                <span>{primaryGenre}</span>
              </>
            )}
            {formattedRating && (
              <>
                <span aria-hidden="true" className="text-white/40">&bull;</span>
                <span className="inline-flex items-center gap-1 text-accent tabular-nums font-semibold">
                  <Star className="w-3.5 h-3.5 fill-accent" aria-hidden="true" />
                  <span>{formattedRating}</span>
                </span>
              </>
            )}
          </div>

          {/* Movie Title */}
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.08] drop-shadow-md line-clamp-2">
            {activeItem.title}
          </h1>

          {/* Short Synopsis */}
          {activeItem.synopsis && (
            <p className="text-sm sm:text-base text-white/80 max-w-xl leading-relaxed line-clamp-3">
              {activeItem.synopsis}
            </p>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
            {safeWatchNowLink ? (
              <a
                href={safeWatchNowLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-ctl bg-accent text-accent-ink hover:opacity-95 font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition-opacity shadow-md"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Watch Now</span>
              </a>
            ) : (
              <Link
                href={`/title/${activeItem.id}`}
                className="px-5 py-2.5 rounded-ctl bg-accent text-accent-ink hover:opacity-95 font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition-opacity shadow-md"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Watch Now</span>
              </Link>
            )}

            <WatchlistButton
              key={`watchlist-${activeItem.id}`}
              mediaId={activeItem.id}
              variant="hero"
              appearance="translucent"
              addLabel="My List"
            />

            <Link
              href={`/title/${activeItem.id}`}
              aria-label={`More info about ${activeItem.title}`}
              className="px-4 py-2.5 rounded-ctl bg-white/10 hover:bg-white/20 border border-white/25 text-white backdrop-blur-md font-medium text-xs sm:text-sm inline-flex items-center gap-2 transition-colors shadow-sm"
            >
              <Info className="w-4 h-4 text-white/85" aria-hidden="true" />
              <span>More Info</span>
            </Link>
          </div>

          {/* Slider indicators + previous/next controls (only when >1 title) */}
          {slideCount > 1 && (
            <div className="flex items-center gap-3 pt-2">
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Featured slides">
                {items.map((item, idx) => {
                  const isActive = idx === safeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Show featured title ${idx + 1}: ${item.title}`}
                      onClick={() => goToSlide(idx)}
                      className="py-2 px-0.5 group focus-visible:outline-accent"
                    >
                      <span
                        className={cn(
                          "block h-1 rounded-full transition-all duration-300",
                          isActive
                            ? "w-9 bg-accent"
                            : "w-5 bg-white/35 group-hover:bg-white/65"
                        )}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 ml-1">
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous featured title"
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white/90 flex items-center justify-center backdrop-blur-md transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next featured title"
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white/90 flex items-center justify-center backdrop-blur-md transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
