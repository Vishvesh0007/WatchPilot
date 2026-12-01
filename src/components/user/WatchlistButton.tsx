"use client";

import { useState, useEffect } from "react";
import { Bookmark, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface WatchlistButtonProps {
  mediaId: string;
  initialInWatchlist?: boolean;
  variant?: "hero" | "card" | "icon" | "compact";
  appearance?: "default" | "translucent";
  addLabel?: string;
  className?: string;
  onToggle?: (inWatchlist: boolean) => void;
}

export function WatchlistButton({
  mediaId,
  initialInWatchlist = false,
  variant = "hero",
  appearance = "default",
  addLabel = "Add to Watchlist",
  className,
  onToggle,
}: WatchlistButtonProps) {
  const [inWatchlist, setInWatchlist] = useState<boolean>(initialInWatchlist);
  const [loading, setLoading] = useState<boolean>(false);

  // Check watchlist status on mount if not provided explicitly
  useEffect(() => {
    let isMounted = true;
    async function checkStatus() {
      try {
        const res = await fetch(`/api/v1/me/watchlist/${encodeURIComponent(mediaId)}`);
        if (res.ok) {
          const data = await res.json();
          if (isMounted && typeof data.inWatchlist === "boolean") {
            setInWatchlist(data.inWatchlist);
          }
        }
      } catch {
        // Silently keep default
      }
    }
    checkStatus();
    return () => {
      isMounted = false;
    };
  }, [mediaId]);

  const handleToggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const nextState = !inWatchlist;
    // Optimistic update
    setInWatchlist(nextState);
    if (onToggle) onToggle(nextState);

    setLoading(true);
    try {
      if (nextState) {
        const res = await fetch("/api/v1/me/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mediaId }),
        });
        if (!res.ok) {
          // Revert on failure
          setInWatchlist(!nextState);
          if (onToggle) onToggle(!nextState);
        }
      } else {
        const res = await fetch(`/api/v1/me/watchlist/${encodeURIComponent(mediaId)}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          setInWatchlist(!nextState);
          if (onToggle) onToggle(!nextState);
        }
      }
    } catch {
      setInWatchlist(!nextState);
      if (onToggle) onToggle(!nextState);
    } finally {
      setLoading(false);
    }
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        disabled={loading}
        title={inWatchlist ? "Remove from watchlist" : "Add to watchlist"}
        aria-label={inWatchlist ? "Remove from watchlist" : "Add to watchlist"}
        className={cn(
          "w-8 h-8 rounded-full flex items-center justify-center transition-all shadow-sm backdrop-blur-md",
          inWatchlist
            ? "bg-accent text-accent-ink hover:bg-accent/90"
            : "bg-surface/80 border border-border text-muted hover:text-text hover:bg-surface-2",
          className
        )}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : inWatchlist ? (
          <Bookmark className="w-4 h-4 fill-current" />
        ) : (
          <Bookmark className="w-4 h-4" />
        )}
      </button>
    );
  }

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={handleToggle}
        disabled={loading}
        className={cn(
          "px-2.5 py-1.5 rounded-ctl text-xs font-medium inline-flex items-center gap-1.5 transition-colors border",
          inWatchlist
            ? "bg-accent/15 border-accent text-accent font-semibold"
            : "bg-surface border-border text-text hover:bg-surface-2",
          className
        )}
      >
        {inWatchlist ? (
          <>
            <Check className="w-3.5 h-3.5" />
            <span>Saved</span>
          </>
        ) : (
          <>
            <Bookmark className="w-3.5 h-3.5" />
            <span>Save</span>
          </>
        )}
      </button>
    );
  }

  // Hero variant
  const isTranslucent = appearance === "translucent";

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={loading}
      className={cn(
        "px-4 py-2.5 rounded-ctl border text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-all shadow-sm",
        isTranslucent
          ? inWatchlist
            ? "bg-accent/25 border-accent text-white font-semibold backdrop-blur-md hover:bg-accent/35"
            : "bg-white/10 border-white/25 text-white backdrop-blur-md hover:bg-white/20"
          : inWatchlist
            ? "bg-accent/15 border-accent text-accent font-semibold shadow-inner"
            : "bg-surface border-border text-text hover:bg-surface-2",
        className
      )}
    >
      {loading ? (
        <>
          <Loader2 className={cn("w-4 h-4 animate-spin", isTranslucent ? "text-white" : "text-accent")} />
          <span>{inWatchlist ? (isTranslucent ? "In My List" : "In Watchlist") : "Saving..."}</span>
        </>
      ) : inWatchlist ? (
        <>
          <Check className={cn("w-4 h-4", isTranslucent ? "text-accent" : "text-accent")} />
          <span>{isTranslucent ? "In My List" : "In Watchlist"}</span>
        </>
      ) : (
        <>
          <Bookmark className={cn("w-4 h-4", isTranslucent ? "text-white/80" : "text-muted")} />
          <span>{addLabel}</span>
        </>
      )}
    </button>
  );
}
