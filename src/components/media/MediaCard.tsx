"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Star, Bookmark, Check } from "lucide-react";
import { MediaListItem } from "@/modules/media/service";
import { cn } from "@/lib/utils";

interface MediaCardProps {
  media: MediaListItem;
  density?: "comfortable" | "compact";
  fitScore?: number;
}

export function MediaCard({ media, density = "comfortable", fitScore }: MediaCardProps) {
  const [saved, setSaved] = useState(false);
  const [imgError, setImgError] = useState(false);
  const isCompact = density === "compact";

  const typeLabel =
    media.type === "ANIME_MOVIE"
      ? "Anime Movie"
      : media.type === "ANIME_SERIES"
        ? "Anime Series"
        : media.type === "TV_SERIES"
          ? "Series"
          : "Movie";

  const year = media.releaseDate
    ? new Date(media.releaseDate).getFullYear()
    : null;

  const runtime = media.runtimeMinutes
    ? `${Math.floor(media.runtimeMinutes / 60)}h${String(media.runtimeMinutes % 60).padStart(2, "0")}`
    : null;

  const toggleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSaved(!saved);
  };

  return (
    <article
      className={cn(
        "group relative flex flex-col rounded-card border border-border bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-lg overflow-hidden",
        isCompact ? "p-2 gap-1.5" : "p-2.5 gap-2"
      )}
    >
      {/* Poster Media Box */}
      <div className="relative aspect-[2/3] w-full rounded-poster overflow-hidden bg-surface-2">
        {media.posterUrl && !imgError ? (
          <Image
            src={media.posterUrl}
            alt={`${media.title} poster`}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex flex-col justify-end p-2.5 bg-gradient-to-t from-surface-3 via-surface-2 to-surface border border-border">
            <span className="text-[11px] font-semibold text-text line-clamp-2 leading-tight">
              {media.title}
            </span>
          </div>
        )}

        {/* Top Badges (max 2) */}
        <div className="absolute top-2 left-2 flex gap-1 z-10">
          <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-bg/85 backdrop-blur-sm text-text border border-border">
            {media.type.includes("ANIME") ? "ANIME" : "HD"}
          </span>
        </div>

        {media.rating && (
          <div className="absolute top-2 right-2 flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-bg/85 backdrop-blur-sm text-accent border border-border z-10 tabular-nums">
            <Star className="w-2.5 h-2.5 fill-accent" />
            <span>{media.rating.toFixed(1)}</span>
          </div>
        )}

        {/* Bottom Badges */}
        {media.languages.length > 0 && (
          <div className="absolute bottom-2 left-2 z-10">
            <span className="px-1.5 py-0.5 text-[10px] font-medium uppercase rounded bg-bg/85 backdrop-blur-sm text-muted border border-border">
              {media.languages[0]}
            </span>
          </div>
        )}

        {fitScore && (
          <div
            className="absolute bottom-2 right-2 px-1.5 py-0.5 text-[10px] font-bold rounded bg-accent text-accent-ink shadow-sm z-10 tabular-nums"
            title={`${Math.round(fitScore * 100)}% Match`}
          >
            {Math.round(fitScore * 100)}%
          </div>
        )}

        {/* Save Button on Hover */}
        <button
          onClick={toggleSave}
          aria-label={saved ? "Saved to watchlist" : "Save to watchlist"}
          className={cn(
            "absolute top-2 right-2 z-20 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-150 backdrop-blur-md shadow-md",
            saved
              ? "bg-accent text-accent-ink opacity-100"
              : "bg-bg/90 text-text opacity-0 group-hover:opacity-100 hover:bg-surface-3"
          )}
        >
          {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Structured Card Content */}
      <div className="flex flex-col flex-1 justify-between gap-1">
        <div>
          <Link href={`/title/${media.id}`} className="focus:outline-none">
            <h3
              className={cn(
                "font-sans font-medium text-text group-hover:text-accent transition-colors line-clamp-2 leading-snug",
                isCompact ? "text-xs" : "text-sm"
              )}
              title={media.title}
            >
              {media.title}
            </h3>
          </Link>

          {/* Metadata line */}
          <div className="flex items-center gap-1.5 text-[11px] text-muted font-normal mt-0.5 tabular-nums">
            {year && <span>{year}</span>}
            {year && <span>·</span>}
            <span>{typeLabel}</span>
            {runtime && <span>·</span>}
            {runtime && <span>{runtime}</span>}
          </div>
        </div>

        {/* Availability chips row (hidden in compact mode) */}
        {!isCompact && media.availability && media.availability.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 mt-1 pt-1 border-t border-border/40 text-[10px]">
            {media.availability.slice(0, 2).map((av, idx) => (
              <span
                key={idx}
                className={cn(
                  "px-1.5 py-0.5 rounded font-medium border",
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
              <span className="text-faint text-[10px]">+{media.availability.length - 2}</span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
