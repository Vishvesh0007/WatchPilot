"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown, ChevronUp, Compass, Sparkles, Volume2 } from "lucide-react";
import { MediaDetail } from "@/modules/media/service";

interface TitleStoryDetailsProps {
  media: MediaDetail;
}

export function TitleStoryDetails({ media }: TitleStoryDetailsProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const synopsis = media.synopsis || "Detailed synopsis coming soon.";
  const isLong = synopsis.length > 280;

  return (
    <section
      aria-label="Story and Taxonomy Details"
      className="w-full rounded-dialog border border-border bg-surface p-5 sm:p-7 flex flex-col gap-6 shadow-sm"
    >
      {/* Story / Synopsis */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-accent" />
          <h2 className="font-display font-bold text-base sm:text-lg text-text">
            Story & Synopsis
          </h2>
        </div>

        <p className="text-sm text-text leading-relaxed">
          {isLong && !isExpanded ? `${synopsis.slice(0, 280)}...` : synopsis}
        </p>

        {isLong && (
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="self-start inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline mt-1"
          >
            <span>{isExpanded ? "Show less" : "Read full synopsis"}</span>
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {/* Classifications: Genres & Moods */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-border/60 text-xs">
        {/* Genres */}
        <div className="flex flex-col gap-2">
          <span className="flex items-center gap-1.5 text-muted font-medium text-[11px] uppercase tracking-wider">
            <Compass className="w-3.5 h-3.5 text-accent" />
            <span>Genres</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {media.genres.map((g) => (
              <Link
                key={g}
                href={`/genre/${g.toLowerCase()}`}
                className="px-2.5 py-1 rounded-chip border border-border bg-surface-2 text-text hover:border-accent hover:text-accent transition-colors font-medium"
              >
                {g}
              </Link>
            ))}
          </div>
        </div>

        {/* Moods */}
        <div className="flex flex-col gap-2">
          <span className="flex items-center gap-1.5 text-muted font-medium text-[11px] uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-cue" />
            <span>Vibe & Mood</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {media.moods.map((m) => (
              <span
                key={m}
                className="px-2.5 py-1 rounded-chip border border-cue/25 bg-cue/10 text-cue font-medium"
              >
                #{m}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Languages & Audio tracks */}
      {media.languages.length > 0 && (
        <div className="pt-3 border-t border-border/60 flex items-center gap-2 text-xs text-muted">
          <Volume2 className="w-4 h-4 text-muted flex-shrink-0" />
          <span className="font-medium text-text">Available Audio / Subtitles:</span>
          <span className="uppercase">{media.languages.join(", ")}</span>
        </div>
      )}
    </section>
  );
}
