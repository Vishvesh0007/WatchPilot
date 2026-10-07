"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Bookmark,
  Trash2,
  Film,
  Star,
  Search,
  Filter,
  ArrowUpDown,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface WatchlistItem {
  mediaId: string;
  createdAt: string;
  media?: {
    id: string;
    title: string;
    type: string;
    posterUrl: string | null;
    rating: number | null;
    releaseDate: string | null;
    genres: string[];
  };
}

export default function WatchlistPage() {
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<"recent" | "title" | "rating">("recent");

  const fetchWatchlist = async () => {
    try {
      const res = await fetch("/api/v1/me/watchlist");
      if (res.status === 401) {
        // Fallback for unauthenticated demo/guest: query demo parameter
        const demoRes = await fetch("/api/v1/me/watchlist?demo=true");
        if (demoRes.ok) {
          const data = await demoRes.json();
          setItems(data.items || []);
          return;
        }
      }
      if (!res.ok) {
        throw new Error("Unable to load watchlist.");
      }
      const data = await res.json();
      setItems(data.items || []);
    } catch (err: any) {
      setError(err.message || "Failed to load watchlist.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWatchlist();
  }, []);

  const handleRemove = async (mediaId: string) => {
    // Optimistic removal
    const previous = items;
    setItems((prev) => prev.filter((i) => i.mediaId !== mediaId));

    try {
      const res = await fetch(`/api/v1/me/watchlist/${encodeURIComponent(mediaId)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setItems(previous);
      }
    } catch {
      setItems(previous);
    }
  };

  // Filter items
  const filtered = items.filter((item) => {
    if (filterType === "ALL") return true;
    if (filterType === "ANIME") return item.media?.type?.includes("ANIME");
    if (filterType === "MOVIE") return item.media?.type === "MOVIE";
    if (filterType === "SERIES") return item.media?.type?.includes("SERIES") || item.media?.type === "TV_SHOW";
    return true;
  });

  // Sort items
  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === "recent") {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (sortBy === "title") {
      return (a.media?.title || a.mediaId).localeCompare(b.media?.title || b.mediaId);
    }
    if (sortBy === "rating") {
      return (b.media?.rating || 0) - (a.media?.rating || 0);
    }
    return 0;
  });

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border">
        <div>
          <div className="flex items-center gap-2.5 text-accent mb-1.5">
            <Bookmark className="w-6 h-6 fill-accent/20" />
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-text tracking-tight">
              My Watchlist
            </h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-surface-2 border border-border text-muted font-semibold ml-1">
              {items.length} titles
            </span>
          </div>
          <p className="text-sm text-muted">
            Your personal, synchronized list of saved lawful streaming discoveries.
          </p>
        </div>

        {/* Filter and Sort Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Filter Pills */}
          <div className="inline-flex items-center rounded-ctl bg-surface-2 p-1 border border-border text-xs font-medium">
            {(["ALL", "MOVIE", "ANIME", "SERIES"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={cn(
                  "px-3 py-1.5 rounded-ctl transition-all",
                  filterType === t
                    ? "bg-accent text-accent-ink font-semibold shadow-sm"
                    : "text-muted hover:text-text"
                )}
              >
                {t === "ALL" ? "All" : t === "MOVIE" ? "Movies" : t === "ANIME" ? "Anime" : "Series"}
              </button>
            ))}
          </div>

          {/* Sort Select */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-ctl bg-surface-2 border border-border text-xs text-text">
            <ArrowUpDown className="w-3.5 h-3.5 text-muted" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent border-none text-text text-xs focus:outline-none cursor-pointer"
              aria-label="Sort watchlist"
            >
              <option value="recent">Recently Added</option>
              <option value="rating">Highest Rating</option>
              <option value="title">Alphabetical (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Content View */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] rounded-card bg-surface-2 animate-pulse" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-border rounded-card bg-surface p-8 flex flex-col items-center justify-center gap-4 max-w-lg mx-auto">
          <div className="w-14 h-14 rounded-full bg-accent/15 text-accent flex items-center justify-center shadow-inner">
            <Bookmark className="w-7 h-7" />
          </div>
          <div className="flex flex-col gap-1.5">
            <h2 className="text-lg font-bold text-text">Your watchlist is empty</h2>
            <p className="text-xs text-muted leading-relaxed">
              Find lawful titles, movies, and anime series you want to watch later and click
              &quot;Save&quot; to bookmark them here.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/"
              className="px-4 py-2 rounded-ctl bg-accent text-accent-ink font-semibold text-xs inline-flex items-center gap-2 hover:opacity-95"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Explore Catalog</span>
            </Link>
            <Link
              href="/surprise"
              className="px-4 py-2 rounded-ctl border border-border bg-surface-2 text-text font-medium text-xs inline-flex items-center gap-2 hover:bg-surface-3"
            >
              <Sparkles className="w-3.5 h-3.5 text-accent" />
              <span>Surprise Me</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {sorted.map((item) => {
            const m = item.media;
            const title = m?.title || item.mediaId;
            const year = m?.releaseDate ? new Date(m.releaseDate).getFullYear() : null;

            return (
              <div
                key={item.mediaId}
                className="group relative flex flex-col rounded-card bg-surface border border-border hover:border-border-strong hover:shadow-lg transition-all duration-200 overflow-hidden p-2.5 gap-2"
              >
                {/* Poster Box */}
                <div className="relative aspect-[2/3] w-full rounded-poster overflow-hidden bg-surface-2">
                  {m?.posterUrl ? (
                    <Image
                      src={m.posterUrl}
                      alt={title}
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-surface-3">
                      <Film className="w-6 h-6 text-muted/50 mb-1" />
                      <span className="text-[11px] font-semibold text-text line-clamp-2">
                        {title}
                      </span>
                    </div>
                  )}

                  {/* Rating Badge */}
                  {m?.rating && (
                    <div className="absolute top-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded bg-bg/85 backdrop-blur-sm text-[10px] font-bold text-accent border border-border">
                      <Star className="w-2.5 h-2.5 fill-accent" />
                      <span>{m.rating.toFixed(1)}</span>
                    </div>
                  )}

                  {/* Remove Button */}
                  <button
                    type="button"
                    onClick={() => handleRemove(item.mediaId)}
                    title="Remove from watchlist"
                    aria-label={`Remove ${title} from watchlist`}
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-bg/90 backdrop-blur-md border border-border text-muted hover:text-red-400 hover:bg-surface-2 flex items-center justify-center transition-colors shadow-sm"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Details */}
                <div className="flex flex-col flex-1 justify-between gap-1 text-text">
                  <div>
                    <Link
                      href={`/title/${item.mediaId}`}
                      className="text-xs font-semibold hover:text-accent transition-colors line-clamp-1"
                    >
                      {title}
                    </Link>
                    <div className="flex items-center gap-1.5 text-[11px] text-muted mt-0.5">
                      {year && <span>{year}</span>}
                      {year && <span>·</span>}
                      <span>{m?.type?.includes("ANIME") ? "Anime" : "Title"}</span>
                    </div>
                  </div>

                  <Link
                    href={`/title/${item.mediaId}`}
                    className="mt-1 pt-1 border-t border-border/40 text-[11px] font-medium text-accent inline-flex items-center gap-1 hover:underline"
                  >
                    <span>Where to watch</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
