"use client";

import { useState, useRef, useCallback, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Sparkles,
  Compass,
  Clock,
  Globe,
  RefreshCw,
  X,
  ArrowRight,
  MessageSquare,
  Bookmark,
  ThumbsDown,
  AlertCircle,
} from "lucide-react";
import { MediaListItem } from "@/modules/media/service";
import { evaluateMoodPick, MoodPickResult } from "@/modules/discovery/mood-picks";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DecisionStripMoodOption {
  slug: string;
  name: string;
  count: number;
}

export interface DecisionStripLanguageOption {
  slug?: string;
  code: string;
  name?: string;
  count: number;
}

interface DecisionStripProps {
  candidates?: MediaListItem[];
  moods?: DecisionStripMoodOption[];
  languages?: DecisionStripLanguageOption[];
  aiEnabled?: boolean;
}

interface Pick {
  media: MediaListItem;
  reason: string;
  fitScore: number;
  topFeatures?: [string, string?];
  usedAI?: boolean;
  isExactMatch?: boolean;
}

type FeedbackAction =
  | "clicked"
  | "saved"
  | "watched"
  | "dismissed"
  | "not_interested"
  | "rated";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const FALLBACK_MOODS: DecisionStripMoodOption[] = [
  { slug: "happy", name: "Happy", count: 0 },
  { slug: "feel-good", name: "Feel-Good", count: 0 },
  { slug: "motivational", name: "Motivational", count: 0 },
  { slug: "emotional", name: "Emotional", count: 0 },
  { slug: "funny", name: "Funny", count: 0 },
  { slug: "tense", name: "Tense", count: 0 },
  { slug: "mind-bending", name: "Mind-Bending", count: 0 },
  { slug: "inspirational", name: "Inspirational", count: 0 },
];

const AI_SUGGESTIONS = [
  "I feel happy today",
  "I need motivation",
  "Suggest something emotional",
  "I want a mind-bending thriller",
  "Find a movie released in 1990",
  "Suggest a funny movie under 90 minutes",
] as const;

const TIMES = [
  { value: 30 as const, label: "Under 30m" },
  { value: 90 as const, label: "Under 90m" },
  { value: 120 as const, label: "Under 2h" },
  { value: "any" as const, label: "Anytime" },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Call feedback endpoint — fire and forget, never throws to caller */
async function sendFeedback(
  mediaId: string,
  action: FeedbackAction
): Promise<void> {
  try {
    await fetch("/api/v1/recommendations/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mediaId,
        action,
        sessionId: crypto.randomUUID(),
      }),
    });
  } catch {
    // silent — telemetry is best-effort
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function DecisionStrip({
  candidates = [],
  moods = [],
  languages = [],
  aiEnabled = true,
}: DecisionStripProps) {
  const orderedMoods = useMemo(() => {
    const source = moods.length > 0 ? moods : FALLBACK_MOODS;
    const withTitles = source.filter((m) => m.count > 0);
    const withoutTitles = source.filter((m) => m.count === 0);
    return [...withTitles, ...withoutTitles];
  }, [moods]);

  // Mode: "moods" (pill UI) | "freetext" (natural language input)
  const [mode, setMode] = useState<"moods" | "freetext">("moods");
  const [freeText, setFreeText] = useState("");
  const [showAllMoods, setShowAllMoods] = useState(false);

  const [selectedMood, setSelectedMood] = useState<string>(
    () => orderedMoods[0]?.slug ?? "emotional"
  );
  const [selectedTime, setSelectedTime] = useState<number | "any">("any");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("");
  const [seenIds, setSeenIds] = useState<Set<string>>(new Set());
  const [currentPick, setCurrentPick] = useState<Pick | null>(null);
  const [emptyNotice, setEmptyNotice] = useState<string | null>(null);
  const [closestAlt, setClosestAlt] = useState<MoodPickResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clarifyingQuestion, setClarifyingQuestion] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeMoodObj =
    orderedMoods.find((m) => m.slug === selectedMood) ?? orderedMoods[0];
  const effectiveMood = activeMoodObj?.slug ?? selectedMood;

  const visibleMoods = showAllMoods ? orderedMoods : orderedMoods.slice(0, 8);

  // ---------------------------------------------------------------------------
  // Mood-based pick (DB moods + strict runtime + ranker)
  // ---------------------------------------------------------------------------

  const moodBasedPick = useCallback(async (): Promise<Pick | null> => {
    setEmptyNotice(null);
    setClosestAlt(null);

    let mergedCandidates = [...candidates];
    try {
      const params = new URLSearchParams({ mood: effectiveMood, limit: "48" });
      if (selectedLanguage) params.set("language", selectedLanguage);
      const res = await fetch(`/api/v1/media?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { items?: MediaListItem[] };
        if (Array.isArray(data.items) && data.items.length > 0) {
          const seenMap = new Map<string, MediaListItem>();
          for (const item of data.items) seenMap.set(item.id, item);
          for (const item of candidates) {
            if (!seenMap.has(item.id)) seenMap.set(item.id, item);
          }
          mergedCandidates = Array.from(seenMap.values());
        }
      }
    } catch {
      // Offline / unit test environments use candidates prop directly
    }

    const evaluation = evaluateMoodPick(
      mergedCandidates,
      effectiveMood,
      selectedTime,
      seenIds,
      selectedLanguage || undefined
    );

    if (evaluation.pick) {
      return {
        media: evaluation.pick.media,
        fitScore: evaluation.pick.fitScore,
        reason: evaluation.pick.reason,
        topFeatures: evaluation.pick.topFeatures,
        usedAI: false,
        isExactMatch: true,
      };
    }

    const moodLabel = activeMoodObj?.name ?? effectiveMood;
    const timeLabel =
      TIMES.find((t) => t.value === selectedTime)?.label ?? `${selectedTime}m`;
    setEmptyNotice(
      selectedLanguage
        ? "No titles matching your selected language are currently available in the WatchPilot catalogue."
        : selectedTime === "any"
          ? `No published titles are tagged with "${moodLabel}" yet.`
          : `No exact match found for "${moodLabel}" with ${timeLabel.toLowerCase()}.`
    );
    setClosestAlt(evaluation.closestAlternative);
    return null;
  }, [candidates, effectiveMood, activeMoodObj, selectedTime, selectedLanguage, seenIds]);

  // ---------------------------------------------------------------------------
  // AI-powered pick (free-text mode)
  // ---------------------------------------------------------------------------

  const aiFindPick = useCallback(async (query: string): Promise<Pick | null> => {
    setEmptyNotice(null);
    setClosestAlt(null);

    try {
      const res = await fetch("/api/v1/recommendations/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query,
          limit: 8,
          session: {
            time_available_minutes: selectedTime !== "any" ? selectedTime : null,
          },
        }),
      });

      if (!res.ok) {
        if (res.status === 429) {
          setError("You've reached the AI query limit. Try again later.");
          return null;
        }
        throw new Error(`API error ${res.status}`);
      }

      const data = (await res.json()) as {
        items?: {
          media: MediaListItem;
          fit_score: number;
          reason: string;
        }[];
        explanation?: string | null;
        clarifying_question?: string | null;
        meta?: { used_ai: boolean };
      };

      if (data.clarifying_question && (!data.items || data.items.length === 0)) {
        setClarifyingQuestion(data.clarifying_question);
        return null;
      }

      setClarifyingQuestion(null);

      // Pick the top result not already seen
      const fresh =
        (data.items ?? []).find((item) => !seenIds.has(item.media.id)) ??
        data.items?.[0];

      if (!fresh) {
        setEmptyNotice(
          data.explanation ||
            "No matching titles found in our catalog for that request. Try broadening your mood, genre, language, year, or runtime."
        );
        return null;
      }

      return {
        media: fresh.media,
        reason: fresh.reason,
        fitScore: fresh.fit_score,
        topFeatures: [data.meta?.used_ai ? "AI match" : "Smart match", undefined],
        usedAI: data.meta?.used_ai ?? false,
        isExactMatch: true,
      };
    } catch {
      setError("Could not reach the recommendation service. Please try again.");
      return null;
    }
  }, [seenIds, selectedTime]);

  // ---------------------------------------------------------------------------
  // Main pick handler
  // ---------------------------------------------------------------------------

  const findPick = useCallback(
    async (overrideQuery?: string) => {
      setIsLoading(true);
      setError(null);

      let pick: Pick | null = null;
      const queryText = typeof overrideQuery === "string" ? overrideQuery : freeText;

      if (mode === "freetext" && queryText.trim()) {
        pick = await aiFindPick(queryText.trim());
      } else {
        pick = await moodBasedPick();
      }

      if (pick) {
        setSeenIds((prev) => new Set(prev).add(pick!.media.id));
        setCurrentPick(pick);
        sendFeedback(pick.media.id, "clicked");
      } else {
        setCurrentPick(null);
      }

      setIsLoading(false);
    },
    [mode, freeText, aiFindPick, moodBasedPick]
  );

  // ---------------------------------------------------------------------------
  // Feedback handlers
  // ---------------------------------------------------------------------------

  const handleSave = () => {
    if (!currentPick) return;
    sendFeedback(currentPick.media.id, "saved");
    // Visual confirmation: briefly flash the button (handled via state if needed)
  };

  const handleNotInterested = () => {
    if (!currentPick) return;
    sendFeedback(currentPick.media.id, "not_interested");
    setCurrentPick(null);
  };

  const handleDismiss = () => {
    if (currentPick) sendFeedback(currentPick.media.id, "dismissed");
    setCurrentPick(null);
    setClarifyingQuestion(null);
  };

  const handleAnotherPick = () => {
    findPick();
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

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

        <div className="flex items-center gap-2 self-end sm:self-auto">
          {/* Mode toggle */}
          {aiEnabled && (
            <div className="flex rounded-chip border border-border overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setMode("moods")}
                className={cn(
                  "px-2.5 py-1 font-medium transition-colors",
                  mode === "moods"
                    ? "bg-accent text-accent-ink"
                    : "text-muted hover:text-text bg-surface-2"
                )}
                aria-pressed={mode === "moods"}
              >
                Mood Picks
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("freetext");
                  setTimeout(() => textareaRef.current?.focus(), 50);
                }}
                className={cn(
                  "px-2.5 py-1 font-medium transition-colors flex items-center gap-1",
                  mode === "freetext"
                    ? "bg-accent text-accent-ink"
                    : "text-muted hover:text-text bg-surface-2"
                )}
                aria-pressed={mode === "freetext"}
              >
                <Sparkles className="w-3 h-3" />
                AI
              </button>
            </div>
          )}

          {currentPick && (
            <button
              onClick={handleDismiss}
              aria-label="Dismiss recommendation"
              className="p-1.5 rounded-ctl text-muted hover:text-text hover:bg-surface-2 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Free-text AI input */}
      {mode === "freetext" && aiEnabled && (
        <div className="flex flex-col gap-2">
          <label htmlFor="ds-freetext" className="text-xs font-medium text-muted flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-accent" />
            Tell me what you want to watch
          </label>
          <div className="flex gap-2">
            <textarea
              id="ds-freetext"
              ref={textareaRef}
              rows={2}
              placeholder='Tell me how you’re feeling or what you want to watch (e.g. "I feel unmotivated" or "Funny movie from the 2000s under 2 hours")'
              value={freeText}
              onChange={(e) => setFreeText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void findPick();
                }
              }}
              className="flex-1 resize-none rounded-card border border-border bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-accent/50 focus:border-accent transition-colors"
            />
          </div>
          {/* Quick AI suggestion chips */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[11px] text-muted mr-0.5">Try:</span>
            {AI_SUGGESTIONS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setFreeText(chip);
                  void findPick(chip);
                }}
                className="px-2.5 py-0.5 rounded-chip border border-border bg-surface-2 text-[11px] text-muted hover:text-text hover:border-accent/50 transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>
          {clarifyingQuestion && (
            <p aria-live="polite" className="text-xs text-muted flex items-start gap-1.5 p-2 rounded-card bg-surface-2 border border-border">
              <MessageSquare className="w-3.5 h-3.5 mt-0.5 flex-shrink-0 text-accent" />
              {clarifyingQuestion}
            </p>
          )}
        </div>
      )}

      {/* Pill selectors (mood mode) */}
      {mode === "moods" && (
        <div className="flex flex-wrap items-center gap-4 text-xs">
          {/* Mood Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 font-medium text-muted">
              <Compass className="w-3.5 h-3.5 text-accent" />
              <span>I feel:</span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {visibleMoods.map((m) => (
                <button
                  key={m.slug}
                  type="button"
                  onClick={() => {
                    setSelectedMood(m.slug);
                    setEmptyNotice(null);
                    setClosestAlt(null);
                  }}
                  className={cn(
                    "px-2.5 py-1 rounded-chip border text-xs font-medium transition-all duration-150 inline-flex items-center gap-1",
                    effectiveMood === m.slug
                      ? "bg-accent text-accent-ink border-accent font-semibold shadow-sm"
                      : "bg-surface-2 text-text border-border hover:border-accent/50"
                  )}
                >
                  <span>{m.name}</span>
                  {m.count > 0 && (
                    <span className="text-[10px] opacity-75 tabular-nums">({m.count})</span>
                  )}
                </button>
              ))}
              {orderedMoods.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAllMoods((v) => !v)}
                  className="px-2.5 py-1 rounded-chip border border-dashed border-border text-[11px] text-muted hover:text-text transition-colors"
                >
                  {showAllMoods ? "Show fewer" : `+${orderedMoods.length - 8} more`}
                </button>
              )}
            </div>
          </div>

          {/* Time Selector */}
          <div className="flex flex-wrap items-center gap-2 sm:ml-4">
            <span className="flex items-center gap-1.5 font-medium text-muted">
              <Clock className="w-3.5 h-3.5 text-cue" />
              <span>Time:</span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {TIMES.map((t) => (
                <button
                  key={String(t.value)}
                  type="button"
                  onClick={() => setSelectedTime(t.value as number | "any")}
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

          {/* Language Selector */}
          {languages.length > 0 && (
            <div className="flex items-center gap-2 sm:ml-2">
              <label
                htmlFor="decision-strip-language"
                className="flex items-center gap-1.5 font-medium text-muted"
              >
                <Globe className="w-3.5 h-3.5 text-cue" />
                <span>Language:</span>
              </label>
              <select
                id="decision-strip-language"
                value={selectedLanguage}
                onChange={(e) => {
                  setSelectedLanguage(e.target.value);
                  setEmptyNotice(null);
                  setClosestAlt(null);
                }}
                className="px-2.5 py-1 rounded-chip border border-border bg-surface-2 text-xs text-text focus:outline-none focus:border-accent"
              >
                <option value="">Any Language</option>
                {languages.map((l) => {
                  const val = l.slug || l.code;
                  return (
                    <option key={val} value={val}>
                      {l.name || l.code.toUpperCase()}
                    </option>
                  );
                })}
              </select>
            </div>
          )}
        </div>
      )}

      {/* CTA */}
      <div className="flex items-center gap-3">
        <button
          id="decision-strip-find-btn"
          type="button"
          onClick={() => void findPick()}
          disabled={isLoading || (mode === "freetext" && !freeText.trim())}
          className="px-4 py-2 rounded-ctl bg-accent text-accent-ink font-semibold text-xs inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Finding…</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>{currentPick ? "Try Again" : "Find Me Something"}</span>
            </>
          )}
        </button>

        {error && (
          <p className="text-xs text-red-500 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" />
            {error}
          </p>
        )}
      </div>

      {/* Empty / Closest Alternative notice */}
      {!currentPick && emptyNotice && (
        <div
          aria-live="polite"
          className="p-4 rounded-card border border-dashed border-border bg-surface-2/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
        >
          <div className="flex flex-col gap-1">
            <p className="font-medium text-text">{emptyNotice}</p>
            {closestAlt && (
              <p className="text-muted">
                Closest {activeMoodObj?.name ?? effectiveMood} title available is{" "}
                <strong className="text-text">{closestAlt.media.title}</strong> (
                {closestAlt.media.runtimeMinutes
                  ? `${closestAlt.media.runtimeMinutes}m`
                  : "runtime unspecified"}
                ).
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {closestAlt && (
              <button
                type="button"
                onClick={() => {
                  setCurrentPick({
                    media: closestAlt.media,
                    reason: closestAlt.reason,
                    fitScore: closestAlt.fitScore,
                    topFeatures: closestAlt.topFeatures,
                    usedAI: false,
                    isExactMatch: false,
                  });
                  setEmptyNotice(null);
                  setClosestAlt(null);
                }}
                className="px-3 py-1.5 rounded-ctl border border-border bg-surface text-text hover:border-accent text-xs font-medium transition-colors"
              >
                Show closest alternative
              </button>
            )}
            {mode === "moods" && (
              <Link
                href={`/mood/${effectiveMood}`}
                className="px-3 py-1.5 rounded-ctl bg-surface-3 text-text hover:text-accent text-xs font-medium inline-flex items-center gap-1 transition-colors"
              >
                <span>Browse {activeMoodObj?.name ?? effectiveMood}</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Pick card */}
      {currentPick && (
        <div
          aria-live="polite"
          aria-atomic="true"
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
                {/* Fit score badge */}
                <span className="px-2 py-0.5 rounded-chip text-[10px] font-bold uppercase bg-accent text-accent-ink shadow-sm">
                  {Math.round(currentPick.fitScore * 100)}% Fit
                </span>

                {/* AI badge */}
                {currentPick.usedAI && (
                  <span className="px-2 py-0.5 rounded-chip text-[10px] font-semibold bg-violet-500/15 text-violet-400 border border-violet-500/20 flex items-center gap-1">
                    <Sparkles className="w-2.5 h-2.5" />
                    AI-powered
                  </span>
                )}

                {currentPick.isExactMatch === false && (
                  <span className="px-2 py-0.5 rounded-chip text-[10px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/25">
                    Closest alternative
                  </span>
                )}

                {/* Top features (fit meter) */}
                {currentPick.topFeatures?.filter(Boolean).map((f) => (
                  <span
                    key={f}
                    className="px-2 py-0.5 rounded-chip text-[10px] font-medium bg-surface-3 text-muted border border-border"
                  >
                    {f}
                  </span>
                ))}

                <span className="text-xs text-muted">
                  {currentPick.media.releaseDate
                    ? new Date(currentPick.media.releaseDate).getFullYear()
                    : null}{" "}
                  · {currentPick.media.type.replace("_", " ")}{" "}
                  {currentPick.media.runtimeMinutes
                    ? `· ${currentPick.media.runtimeMinutes}m`
                    : null}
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
                onClick={() => sendFeedback(currentPick!.media.id, "clicked")}
                className="px-3.5 py-1.5 rounded-ctl bg-accent text-accent-ink font-semibold text-xs inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity"
              >
                <span>Where to watch</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              <button
                type="button"
                onClick={handleSave}
                className="px-3 py-1.5 rounded-ctl border border-border bg-surface text-text hover:bg-surface-3 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                aria-label="Save to watchlist"
              >
                <Bookmark className="w-3.5 h-3.5 text-muted" />
                <span>Save</span>
              </button>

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
                onClick={handleNotInterested}
                className="px-3 py-1.5 rounded-ctl text-muted hover:text-text text-xs transition-colors flex items-center gap-1"
              >
                <ThumbsDown className="w-3 h-3" />
                Not interested
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
