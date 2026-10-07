"use client";

import { useState } from "react";
import { Tv, PlayCircle, Clock } from "lucide-react";
import { SeasonItem } from "@/modules/media/service";
import { cn } from "@/lib/utils";

interface TitleSeasonsEpisodesProps {
  seasons: SeasonItem[];
}

export function TitleSeasonsEpisodes({ seasons }: TitleSeasonsEpisodesProps) {
  const [selectedSeasonIdx, setSelectedSeasonIdx] = useState(0);

  if (!seasons || seasons.length === 0) return null;

  const currentSeason = seasons[selectedSeasonIdx] || seasons[0];

  return (
    <section
      aria-label="Seasons and Episode Guide"
      className="w-full rounded-dialog border border-border bg-surface p-5 sm:p-7 flex flex-col gap-5 shadow-sm"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-center gap-2">
          <Tv className="w-4 h-4 text-accent" />
          <h2 className="font-display font-bold text-base sm:text-lg text-text">
            Episodes Guide
          </h2>
        </div>

        {/* Season Selector Tabs */}
        {seasons.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {seasons.map((s, idx) => (
              <button
                key={s.number}
                type="button"
                onClick={() => setSelectedSeasonIdx(idx)}
                className={cn(
                  "px-3 py-1 rounded-ctl text-xs font-semibold transition-colors",
                  selectedSeasonIdx === idx
                    ? "bg-accent text-accent-ink shadow-sm"
                    : "bg-surface-2 text-muted hover:text-text border border-border"
                )}
              >
                {s.title || `Season ${s.number}`}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Episode list */}
      <div className="flex flex-col divide-y divide-border/60 max-h-96 overflow-y-auto pr-1">
        {currentSeason.episodes.map((ep) => (
          <div
            key={ep.number}
            className="py-3 flex items-center justify-between gap-4 hover:bg-surface-2/40 px-2 rounded transition-colors text-xs"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-6 text-center font-bold text-muted tabular-nums">
                {ep.number}
              </span>
              <PlayCircle className="w-4 h-4 text-muted flex-shrink-0" />
              <span className="font-medium text-text truncate">
                {ep.title || `Episode ${ep.number}`}
              </span>
            </div>

            <div className="flex items-center gap-3 text-muted tabular-nums flex-shrink-0">
              {ep.runtimeMinutes && (
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-faint" />
                  <span>{ep.runtimeMinutes}m</span>
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
