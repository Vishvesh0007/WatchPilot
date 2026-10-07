"use client";

import { useState, useEffect } from "react";
import { Star, Loader2, Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface RatingWidgetProps {
  mediaId: string;
  initialRating?: number | null;
  onRated?: (value: number | null) => void;
  className?: string;
  compact?: boolean;
}

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Great",
  5: "Masterpiece",
};

export function RatingWidget({
  mediaId,
  initialRating = null,
  onRated,
  className,
  compact = false,
}: RatingWidgetProps) {
  const [rating, setRating] = useState<number | null>(initialRating);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function fetchRating() {
      if (initialRating !== undefined && initialRating !== null) return;
      try {
        const res = await fetch(`/api/v1/me/ratings?mediaId=${encodeURIComponent(mediaId)}`);
        if (res.ok) {
          const data = await res.json();
          if (isMounted && typeof data.value === "number") {
            setRating(data.value);
          }
        }
      } catch {
        // Silently keep default
      }
    }
    fetchRating();
    return () => {
      isMounted = false;
    };
  }, [mediaId, initialRating]);

  const handleRate = async (value: number) => {
    // If clicking same rating, remove it
    const newValue = rating === value ? null : value;
    const prevRating = rating;

    setRating(newValue);
    if (onRated) onRated(newValue);
    setLoading(true);

    try {
      if (newValue !== null) {
        const res = await fetch("/api/v1/me/ratings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mediaId, value: newValue }),
        });
        if (!res.ok) {
          setRating(prevRating);
          if (onRated) onRated(prevRating);
        } else {
          setFeedback(`Rated ${newValue}/5`);
          setTimeout(() => setFeedback(null), 2500);
        }
      } else {
        const res = await fetch(`/api/v1/me/ratings?mediaId=${encodeURIComponent(mediaId)}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          setRating(prevRating);
          if (onRated) onRated(prevRating);
        } else {
          setFeedback("Rating removed");
          setTimeout(() => setFeedback(null), 2000);
        }
      }
    } catch {
      setRating(prevRating);
      if (onRated) onRated(prevRating);
    } finally {
      setLoading(false);
    }
  };

  const activeScore = hoverRating ?? rating ?? 0;

  if (compact) {
    return (
      <div className={cn("inline-flex items-center gap-1", className)}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            disabled={loading}
            onClick={() => handleRate(star)}
            onMouseEnter={() => setHoverRating(star)}
            onMouseLeave={() => setHoverRating(null)}
            className="p-1 focus:outline-none focus:ring-1 focus:ring-accent rounded transition-transform hover:scale-110"
            aria-label={`Rate ${star} of 5 stars`}
          >
            <Star
              className={cn(
                "w-4 h-4 transition-colors",
                star <= activeScore
                  ? "text-amber-400 fill-amber-400"
                  : "text-muted/40 hover:text-muted"
              )}
            />
          </button>
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "p-3 rounded-card bg-surface-2/60 border border-border flex flex-col gap-2",
        className
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-text uppercase tracking-wider">
          Your Rating
        </span>
        {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />}
        {feedback && !loading && (
          <span className="text-xs text-accent font-medium inline-flex items-center gap-1">
            <Check className="w-3 h-3" />
            {feedback}
          </span>
        )}
      </div>

      <div
        className="flex items-center gap-1.5"
        role="radiogroup"
        aria-label="Rate this title 1 to 5 stars"
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={rating === star}
            aria-label={`${star} star${star > 1 ? "s" : ""} - ${RATING_LABELS[star]}`}
            disabled={loading}
            onClick={() => handleRate(star)}
            onMouseEnter={() => setHoverRating(star)}
            onMouseLeave={() => setHoverRating(null)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" && star < 5) handleRate(star + 1);
              if (e.key === "ArrowLeft" && star > 1) handleRate(star - 1);
            }}
            className="p-1.5 rounded hover:bg-surface-3 transition-all focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <Star
              className={cn(
                "w-6 h-6 transition-all",
                star <= activeScore
                  ? "text-amber-400 fill-amber-400 scale-105 drop-shadow-sm"
                  : "text-muted/30 hover:text-muted"
              )}
            />
          </button>
        ))}

        <span className="text-xs text-muted font-medium ml-2 min-w-[70px]">
          {activeScore > 0 ? `${activeScore}/5 (${RATING_LABELS[activeScore]})` : "Not rated"}
        </span>
      </div>
    </div>
  );
}
