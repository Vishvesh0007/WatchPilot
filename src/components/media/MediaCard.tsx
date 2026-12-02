"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Film, Star } from "lucide-react";
import { MediaListItem } from "@/modules/media/service";
import { cn } from "@/lib/utils";
import { WatchlistButton } from "@/components/user/WatchlistButton";

interface MediaCardProps {
  media: MediaListItem;
  density?: "comfortable" | "compact";
  variant?: "catalog" | "trending";
  fitScore?: number;
}

export function MediaCard({
  media,
  density = "comfortable",
  variant = "catalog",
  fitScore,
}: MediaCardProps) {
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  const isTrending = variant === "trending";
  const isCompact = density === "compact" || isTrending;

  const typeLabel =
    media.type === "ANIME_MOVIE"
      ? "Anime Movie"
      : media.type === "ANIME_SERIES"
        ? "Anime Series"
        : media.type === "TV_SERIES"
          ? "Series"
          : "Movie";

  const shortBadgeLabel = media.type.includes("ANIME")
    ? "ANIME"
    : media.type === "TV_SERIES"
      ? "SERIES"
      : "MOVIE";

  const year = media.releaseDate
    ? new Date(media.releaseDate).getFullYear()
    : null;

  const runtime =
    !isTrending && media.runtimeMinutes
      ? `${Math.floor(media.runtimeMinutes / 60)}h ${media.runtimeMinutes % 60}m`
      : null;

  const formattedRating =
    typeof media.rating === "number" && media.rating > 0
      ? media.rating.toFixed(1)
      : null;

  return (
    <article
      className={cn(
        "group relative flex flex-col rounded-[15px] border border-border/80 bg-surface transition-all duration-250 ease-out hover:-translate-y-0.5 hover:border-border-strong hover:shadow-xl overflow-hidden",
        isCompact ? "p-2 gap-2" : "p-2.5 gap-2.5"
      )}
    >
      {/* Poster Media Box (2:3 aspect ratio) */}
      <div className="relative aspect-[2/3] w-full rounded-[12px] overflow-hidden bg-surface-2">
        <Link
          href={`/title/${media.id}`}
          aria-label={`View details for ${media.title}`}
          className="block w-full h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
        >
          {media.posterUrl && !imgError ? (
            <>
              {!imgLoaded && (
                <div className="absolute inset-0 bg-surface-2 animate-pulse" />
              )}
              <Image
                src={media.posterUrl}
                alt={`${media.title} poster`}
                fill
                sizes={
                  isTrending
                    ? "(max-width: 640px) 136px, 168px"
                    : "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                }
                className={cn(
                  "object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]",
                  imgLoaded ? "opacity-100" : "opacity-0"
                )}
                loading="lazy"
                onLoad={() => setImgLoaded(true)}
                onError={() => setImgError(true)}
              />
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-3 bg-gradient-to-t from-surface-3 via-surface-2 to-surface text-center">
              <Film className="w-7 h-7 text-accent/50" aria-hidden="true" />
              <span className="text-[11px] font-semibold text-text line-clamp-2 leading-tight">
                {media.title}
              </span>
            </div>
          )}

          {/* Subtle bottom gradient for poster depth & badge legibility */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#090C11]/85 via-[#090C11]/15 to-transparent pointer-events-none" />

          {/* Framer-style Hover Reveal Overlay (desktop) */}
          {!isTrending && (
            <div className="hidden md:flex absolute inset-0 flex-col justify-end p-3 bg-gradient-to-t from-[#090C11]/95 via-[#090C11]/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-250 ease-out pointer-events-none">
              {(year || formattedRating) && (
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-white/85 mb-1 tabular-nums">
                  {year && <span>{year}</span>}
                  {year && formattedRating && <span aria-hidden="true">&middot;</span>}
                  {formattedRating && (
                    <span className="inline-flex items-center gap-0.5 text-accent">
                      <Star className="w-2.5 h-2.5 fill-accent" aria-hidden="true" />
                      {formattedRating}
                    </span>
                  )}
                </div>
              )}
              {media.synopsis && (
                <p className="text-[11px] text-white/80 line-clamp-2 leading-snug mb-2">
                  {media.synopsis}
                </p>
              )}
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent">
                <span>More Info</span>
                <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-0.5" />
              </span>
            </div>
          )}

          {/* Top-Left Content Type Badge */}
          <div className="absolute top-2 left-2 flex gap-1 z-10 pointer-events-none">
            <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded bg-[#090C11]/75 backdrop-blur-md text-white/90 border border-white/15">
              {shortBadgeLabel}
            </span>
          </div>

          {/* Bottom-Left Rating Badge (visible when available) */}
          {formattedRating && (
            <div className="absolute bottom-2 left-2 flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-[#090C11]/80 backdrop-blur-md text-accent border border-white/15 z-10 tabular-nums pointer-events-none md:group-hover:opacity-0 transition-opacity duration-200">
              <Star className="w-2.5 h-2.5 fill-accent" aria-hidden="true" />
              <span>{formattedRating}</span>
            </div>
          )}

          {/* Bottom-Right Fit Match Badge (when AI fitScore exists) */}
          {fitScore && (
            <div
              className="absolute bottom-2 right-2 px-1.5 py-0.5 text-[10px] font-bold rounded bg-accent text-accent-ink shadow-sm z-10 tabular-nums pointer-events-none"
              title={`${Math.round(fitScore * 100)}% Match`}
            >
              {Math.round(fitScore * 100)}%
            </div>
          )}
        </Link>

        {/* Top-Right Watchlist Bookmark Button (independent interactive control) */}
        <div className="absolute top-2 right-2 z-20">
          <WatchlistButton mediaId={media.id} variant="icon" />
        </div>
      </div>

      {/* Card Information Hierarchy */}
      <div className="flex flex-col flex-1 justify-between gap-1.5 px-0.5">
        <div>
          <Link
            href={`/title/${media.id}`}
            className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            <h3
              className={cn(
                "font-sans font-semibold text-text group-hover:text-accent transition-colors duration-200 line-clamp-2 leading-snug",
                isCompact ? "text-xs sm:text-[13px]" : "text-sm"
              )}
              title={media.title}
            >
              {media.title}
            </h3>
          </Link>

          {/* Compact Metadata Row */}
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted font-normal mt-1 tabular-nums">
            {year && <span>{year}</span>}
            {year && <span aria-hidden="true">&middot;</span>}
            <span>{typeLabel}</span>
            {runtime && (
              <>
                <span aria-hidden="true">&middot;</span>
                <span>{runtime}</span>
              </>
            )}
            {isTrending && formattedRating && (
              <>
                <span aria-hidden="true">&middot;</span>
                <span className="inline-flex items-center gap-0.5 text-accent font-medium">
                  <Star className="w-2.5 h-2.5 fill-accent" aria-hidden="true" />
                  {formattedRating}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Genre Tags (Catalog comfortable mode) */}
        {!isCompact && media.genres && media.genres.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            {media.genres.slice(0, 2).map((genre) => (
              <span
                key={genre}
                className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-surface-2 text-muted border border-border/60 truncate max-w-[96px]"
              >
                {genre}
              </span>
            ))}
          </div>
        )}

        {/* Streaming Provider Chips (Catalog variant only) */}
        {!isCompact && media.availability && media.availability.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-border/40 text-[10px]">
            {media.availability.slice(0, 2).map((av, idx) => (
              <span
                key={`${av.provider}-${idx}`}
                className={cn(
                  "px-1.5 py-0.5 rounded font-medium border truncate max-w-[100px]",
                  av.type === "SUBSCRIPTION"
                    ? "bg-av-subscription/10 text-av-subscription border-av-subscription/20"
                    : av.type === "RENT"
                      ? "bg-av-rent/10 text-av-rent border-av-rent/20"
                      : "bg-surface-2 text-muted border-border"
                )}
              >
                {av.provider}
              </span>
            ))}
            {media.availability.length > 2 && (
              <span className="text-faint text-[10px] font-medium">
                +{media.availability.length - 2} more
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
