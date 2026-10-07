"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Sparkles, Compass, Clock, RefreshCw, X, ArrowRight, ExternalLink } from "lucide-react";
import { MediaListItem } from "@/modules/media/service";
import { cn } from "@/lib/utils";

interface DecisionStripProps {
  candidates?: MediaListItem[];
}

export function DecisionStrip({ candidates = [] }: DecisionStripProps) {
  const [selectedMood, setSelectedMood] = useState<string>("emotional");
  const [selectedTime, setSelectedTime] = useState<number | "any">(120);
  const [seenIds, setSeenIds] = useState<Set<string>>(new Set());
  const [currentPick, setCurrentPick] = useState<{
    media: MediaListItem;
    reason: string;
    fitScore: number;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const moods = [
    { slug: "emotional", label: "Emotional" },
    { slug: "funny", label: "Funny" },
    { slug: "tense", label: "Tense" },
    { slug: "mind-bending", label: "Mind-Bending" },
    { slug: "light", label: "Lighthearted" },
    { slug: "inspirational", label: "Inspirational" },
  ];

  const times = [
    { value: 30, label: "Under 30m" },
    { value: 90, label: "Under 90m" },
    { value: 120, label: "Under 2h" },
    { value: "any", label: "Anytime" },
  ];

  const findPick = () => {
    setIsLoading(true);

    // Rule-based candidate matching
    const pool = candidates.filter((item) => !seenIds.has(item.id));
    const activePool = pool.length > 0 ? pool : candidates;

    // Score candidates based on mood and time constraints
    const scored = activePool.map((item) => {
      let score = 0.5;
      const reasons: string[] = [];

      // Check runtime match
      if (selectedTime !== "any" && item.runtimeMinutes) {
        if (item.runtimeMinutes <= selectedTime) {
          score += 0.25;
          reasons.push(`runs comfortably under ${selectedTime} minutes (${item.runtimeMinutes}m)`);
        } else {
          score -= 0.2;
        }
      } else {
        reasons.push("flexible runtime");
      }

      // Check mood match
      const itemMoods = item.moods.map((m) => m.toLowerCase());
      if (itemMoods.some((m) => m.includes(selectedMood))) {
        score += 0.25;
        reasons.push(`deeply matches your mood for ${selectedMood} cinema`);
      } else {
        reasons.push(`features critically acclaimed narrative craft (${item.rating ? `${item.rating}/10` : "Top Pick"})`);
      }

      return {
        media: item,
        fitScore: Math.min(0.98, Math.max(0.75, score)),
        reason: `Selected because it ${reasons.join(" and ")}.`,
      };
    });

    scored.sort((a, b) => b.fitScore - a.fitScore);
    const topPick = scored[0] || null;

    if (topPick) {
      setSeenIds((prev) => new Set(prev).add(topPick.media.id));
      setCurrentPick(topPick);
    }

    setIsLoading(false);
  };

  const handleAnotherPick = () => {
    findPick();
  };

  const handleDismiss = () => {
    setCurrentPick(null);
  };

  return (
    <section
      aria-label="Decision Strip Discovery Engine"
      className="w-full rounded-dialog border border-border bg-surface p-5 sm:p-7 flex flex-col gap-5 relative overflow-hidden shadow-sm"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-ctl bg-accent/15 text-accent border border-accent/25">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display font-bold text-lg text-text">
              The Decision Strip
            </h2>
            <p className="text-xs text-muted">
              Stop scrolling. Pick what fits your evening in one click.
            </p>
          </div>
        </div>

        {currentPick && (
          <button
            onClick={handleDismiss}
            aria-label="Dismiss recommendation"
            className="self-end sm:self-auto p-1.5 rounded-ctl text-muted hover:text-text hover:bg-surface-2 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Selectors */}
      <div className="flex flex-wrap items-center gap-4 text-xs">
        {/* Mood Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 font-medium text-muted">
            <Compass className="w-3.5 h-3.5 text-accent" />
            <span>I feel:</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {moods.map((m) => (
              <button
                key={m.slug}
                type="button"
                onClick={() => setSelectedMood(m.slug)}
                className={cn(
                  "px-2.5 py-1 rounded-chip border text-xs font-medium transition-all duration-150",
                  selectedMood === m.slug
                    ? "bg-accent text-accent-ink border-accent font-semibold shadow-sm"
                    : "bg-surface-2 text-text border-border hover:border-accent/50"
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Time Selector */}
        <div className="flex flex-wrap items-center gap-2 sm:ml-4">
          <span className="flex items-center gap-1.5 font-medium text-muted">
            <Clock className="w-3.5 h-3.5 text-cue" />
            <span>Time:</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {times.map((t) => (
              <button
                key={String(t.value)}
                type="button"
                onClick={() => setSelectedTime(t.value as any)}
                className={cn(
                  "px-2.5 py-1 rounded-chip border text-xs font-medium transition-all duration-150",
                  selectedTime === t.value
                    ? "bg-cue text-white border-cue font-semibold shadow-sm"
                    : "bg-surface-2 text-text border-border hover:border-cue/50"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Find CTA */}
        <button
          type="button"
          onClick={findPick}
          disabled={isLoading}
          className="sm:ml-auto px-4 py-2 rounded-ctl bg-accent text-accent-ink font-semibold text-xs inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity shadow-sm"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{currentPick ? "Recalculate Pick" : "Find Me Something"}</span>
        </button>
      </div>

      {/* Inline Pick Card Result */}
      {currentPick && (
        <div
          aria-live="polite"
          className="mt-2 p-4 sm:p-5 rounded-card border border-border-strong bg-surface-2/90 flex flex-col sm:flex-row gap-5 items-start animate-in fade-in duration-200"
        >
          {/* Poster */}
          {currentPick.media.posterUrl && (
            <div className="relative w-24 sm:w-28 aspect-[2/3] rounded-poster overflow-hidden bg-surface-3 flex-shrink-0 shadow-md">
              <Image
                src={currentPick.media.posterUrl}
                alt={`${currentPick.media.title} poster`}
                fill
                className="object-cover"
              />
            </div>
          )}

          {/* Details */}
          <div className="flex-1 flex flex-col justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded-chip text-[10px] font-bold uppercase bg-accent text-accent-ink shadow-sm">
                  {Math.round(currentPick.fitScore * 100)}% Fit
                </span>
                <span className="text-xs text-muted">
                  {currentPick.media.releaseDate
                    ? new Date(currentPick.media.releaseDate).getFullYear()
                    : null}{" "}
                  · {currentPick.media.type.replace("_", " ")} ·{" "}
                  {currentPick.media.runtimeMinutes}m
                </span>
              </div>

              <h3 className="font-display font-bold text-lg text-text">
                {currentPick.media.title}
              </h3>
              <p className="text-xs text-text/90 mt-1 leading-relaxed">
                {currentPick.reason}
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-border/50">
              <Link
                href={`/title/${currentPick.media.id}`}
                className="px-3.5 py-1.5 rounded-ctl bg-accent text-accent-ink font-semibold text-xs inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity"
              >
                <span>Where to watch</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              <button
                type="button"
                onClick={handleAnotherPick}
                className="px-3 py-1.5 rounded-ctl border border-border bg-surface text-text hover:bg-surface-3 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5 text-muted" />
                <span>Another pick</span>
              </button>

              <button
                type="button"
                onClick={handleDismiss}
                className="px-3 py-1.5 rounded-ctl text-muted hover:text-text text-xs transition-colors"
              >
                Not interested
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
