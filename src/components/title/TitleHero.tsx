"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Star,
  Clock,
  Calendar,
  Globe,
  Film,
  Play,
  Bookmark,
  Check,
  ChevronRight,
  ShieldCheck,
  Download,
  Magnet,
} from "lucide-react";
import { MediaDetail } from "@/modules/media/service";
import { cn } from "@/lib/utils";
import { WatchlistButton } from "@/components/user/WatchlistButton";
import { RatingWidget } from "@/components/user/RatingWidget";

interface TitleHeroProps {
  media: MediaDetail;
  onOpenTrailer?: () => void;
  fitScore?: number;
}

export function TitleHero({ media, onOpenTrailer, fitScore }: TitleHeroProps) {
  const [saved, setSaved] = useState(false);
  const [rated, setRated] = useState<number | null>(null);
  const [showRateModal, setShowRateModal] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [backdropError, setBackdropError] = useState(false);

  const year = media.releaseDate
    ? new Date(media.releaseDate).getFullYear()
    : null;

  const runtime = media.runtimeMinutes
    ? `${Math.floor(media.runtimeMinutes / 60)}h ${media.runtimeMinutes % 60}m`
    : null;

  const typeCategory = media.type.includes("ANIME")
    ? { label: "Anime", href: "/anime" }
    : media.type === "TV_SERIES"
      ? { label: "Series", href: "/series" }
      : { label: "Movies", href: "/movies" };

  const scrollToWatch = () => {
    const el = document.getElementById("where-to-watch");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const isMovie = media.type === "MOVIE";
  const safeWatchNowLink = (() => {
    if (!isMovie || !media.watchNowLink) return null;
    try {
      const parsed = new URL(media.watchNowLink);
      return parsed.protocol === "http:" || parsed.protocol === "https:"
        ? media.watchNowLink
        : null;
    } catch {
      return null;
    }
  })();
  const safeDownloadLink =
    isMovie && media.downloadLink && media.downloadLink.startsWith("https://")
      ? media.downloadLink
      : null;
  const safeTorrentLink =
    isMovie &&
    media.torrentLink &&
    (media.torrentLink.startsWith("https://") ||
      media.torrentLink.toLowerCase().startsWith("magnet:?"))
      ? media.torrentLink
      : null;
  const isMagnetTorrent = Boolean(
    safeTorrentLink && safeTorrentLink.toLowerCase().startsWith("magnet:?")
  );

  return (
    <div className="relative w-full overflow-hidden rounded-dialog border border-border bg-surface shadow-md">
      {/* 1. Full-Bleed Backdrop covering the entire hero card */}
      <div className="absolute inset-0 bg-surface-2 overflow-hidden z-0">
        {media.backdropUrl && !backdropError ? (
          <Image
            src={media.backdropUrl}
            alt={`${media.title} backdrop`}
            fill
            priority
            sizes="100vw"
            className="object-cover object-top opacity-85 dark:opacity-75"
            onError={() => setBackdropError(true)}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-surface-3 via-surface-2 to-surface" />
        )}

        {/* Balanced gradient scrims for full-card text & button contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-surface/95 via-surface/60 to-surface/15" />
        <div className="absolute inset-0 bg-gradient-to-r from-surface/80 via-surface/35 to-transparent" />
      </div>

      {/* 2. Hero Content Section */}
      <div className="relative px-5 sm:px-8 pt-40 sm:pt-52 md:pt-64 pb-8 flex flex-col md:flex-row gap-6 sm:gap-8 items-start md:items-center z-10">
        {/* Overlapping Poster (48px overlap) */}
        <div className="relative w-36 sm:w-48 md:w-56 aspect-[2/3] rounded-poster overflow-hidden bg-surface-2 border-2 border-border shadow-2xl flex-shrink-0">
          {media.posterUrl && !imgError ? (
            <Image
              src={media.posterUrl}
              alt={`${media.title} poster`}
              fill
              priority
              sizes="(max-width: 640px) 144px, (max-width: 768px) 192px, 224px"
              className="object-cover"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-t from-surface-3 to-surface-2 text-center">
              <Film className="w-8 h-8 text-accent/50 mb-2" />
              <span className="text-xs font-semibold text-text line-clamp-2">
                {media.title}
              </span>
            </div>
          )}

          {/* Badges on Poster */}
          <div className="absolute top-2.5 left-2.5 flex gap-1 z-10">
            <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-bg/90 backdrop-blur-md text-text border border-border">
              {media.type.includes("ANIME") ? "ANIME" : "HD"}
            </span>
          </div>
        </div>

        {/* Title Details & Action Hierarchy */}
        <div className="flex-1 flex flex-col justify-end gap-3 text-text">
          {/* Breadcrumb Navigation */}
          <nav
            aria-label="Breadcrumbs"
            className="flex items-center gap-1.5 text-xs text-muted"
          >
            <Link href="/" className="hover:text-text transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-faint" />
            <Link
              href={typeCategory.href}
              className="hover:text-text transition-colors"
            >
              {typeCategory.label}
            </Link>
            {media.genres.length > 0 && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-faint" />
                <Link
                  href={`/genre/${media.genres[0].toLowerCase()}`}
                  className="hover:text-text transition-colors"
                >
                  {media.genres[0]}
                </Link>
              </>
            )}
            <ChevronRight className="w-3.5 h-3.5 text-faint" />
            <span className="text-text font-medium truncate max-w-[200px]">
              {media.title}
            </span>
          </nav>

          {/* Title Header */}
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="px-2 py-0.5 rounded-chip text-[11px] font-bold uppercase bg-surface-2 border border-border text-text">
                {media.type.replace("_", " ")}
              </span>

              {fitScore && (
                <span className="px-2.5 py-0.5 rounded-chip text-[11px] font-bold uppercase bg-accent text-accent-ink shadow-sm">
                  {Math.round(fitScore * 100)}% Fit Match
                </span>
              )}

              {media.rating && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-chip text-xs font-bold bg-surface border border-border text-accent tabular-nums">
                  <Star className="w-3 h-3 fill-accent" />
                  <span>{media.rating.toFixed(1)} / 10</span>
                  <span className="text-muted text-[10px] font-normal">
                    ({media.ratingCount ? `${media.ratingCount.toLocaleString()} votes` : "Verified"})
                  </span>
                </span>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-text drop-shadow-sm">
              {media.title}
            </h1>
            {media.originalTitle && media.originalTitle !== media.title && (
              <p className="text-sm text-muted mt-1 font-serif italic">
                {media.originalTitle}
              </p>
            )}
          </div>

          {/* Metadata Chips */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
            {year && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-accent" />
                <span>{year}</span>
              </span>
            )}
            {runtime && (
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-cue" />
                <span>{runtime}</span>
              </span>
            )}
            {media.originCountry && (
              <span className="flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-muted" />
                <span>Country: {media.originCountry}</span>
              </span>
            )}
          </div>

          {/* Actions Bar */}
          <div className="flex flex-wrap items-center gap-3 pt-3 mt-1 border-t border-border/60">
            {/* Primary Action: Where to watch */}
            <button
              type="button"
              onClick={scrollToWatch}
              className="px-4 py-2.5 rounded-ctl bg-accent text-accent-ink font-semibold text-xs sm:text-sm inline-flex items-center gap-2 hover:opacity-95 transition-opacity shadow-sm"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Where to watch</span>
            </button>

            {/* Trailer Action */}
            {media.trailerUrl && (
              <button
                type="button"
                onClick={onOpenTrailer}
                className="px-4 py-2.5 rounded-ctl border border-border bg-surface text-text hover:bg-surface-2 font-medium text-xs sm:text-sm inline-flex items-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4 text-accent fill-accent/20" />
                <span>Watch Trailer</span>
              </button>
            )}

            {/* Movie Watch Now, Download & Torrent Actions */}
            {safeWatchNowLink && (
              <a
                href={safeWatchNowLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-ctl border border-accent/60 bg-accent/15 text-text hover:bg-accent/25 font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors shadow-sm"
              >
                <Play className="w-4 h-4 text-accent fill-accent/30" />
                <span>Watch Now</span>
              </a>
            )}

            {safeDownloadLink && (
              <a
                href={safeDownloadLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-ctl border border-border bg-surface text-text hover:bg-surface-2 font-medium text-xs sm:text-sm inline-flex items-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4 text-cue" />
                <span>Download</span>
              </a>
            )}

            {safeTorrentLink && (
              <a
                href={safeTorrentLink}
                target={isMagnetTorrent ? undefined : "_blank"}
                rel={isMagnetTorrent ? undefined : "noopener noreferrer"}
                className="px-4 py-2.5 rounded-ctl border border-border bg-surface text-text hover:bg-surface-2 font-medium text-xs sm:text-sm inline-flex items-center gap-2 transition-colors"
              >
                <Magnet className="w-4 h-4 text-cue" />
                <span>Torrent</span>
              </a>
            )}

            {/* Save / Watchlist Toggle */}
            <WatchlistButton mediaId={media.id} />

            {/* Rate Action */}
            <button
              type="button"
              onClick={() => setShowRateModal(true)}
              className="px-3.5 py-2.5 rounded-ctl border border-border bg-surface text-text hover:bg-surface-2 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Star className={cn("w-4 h-4", rated ? "fill-amber-400 text-amber-400" : "text-muted")} />
              <span>{rated ? `Rated ${rated}/5` : "Rate"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Rate Dialog with live RatingWidget */}
      {showRateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-dialog border border-border bg-surface p-6 flex flex-col items-center gap-4 shadow-2xl text-text">
            <h3 className="font-display font-semibold text-base text-text">
              Rate {media.title}
            </h3>
            <p className="text-xs text-muted text-center">
              Share your score on a strict 1 to 5 scale. This updates your taste profile.
            </p>
            <RatingWidget
              mediaId={media.id}
              initialRating={rated}
              onRated={(val) => {
                setRated(val);
                if (val !== null) {
                  setTimeout(() => setShowRateModal(false), 900);
                }
              }}
              className="w-full"
            />
            <button
              type="button"
              onClick={() => setShowRateModal(false)}
              className="text-xs text-muted hover:text-text font-medium mt-1"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
