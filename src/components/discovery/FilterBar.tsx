"use client";

import { useState } from "react";
import { SlidersHorizontal, X, RotateCcw, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ActiveFilters {
  type?: string;
  genre?: string;
  mood?: string;
  language?: string;
  languageKind?: "original" | "audio" | "subtitle";
  year?: number;
  runtimeMax?: number;
}

interface FilterBarProps {
  filters: ActiveFilters;
  onChange: (filters: ActiveFilters) => void;
  availableGenres?: { slug: string; name: string }[];
  availableMoods?: { slug: string; name: string }[];
  availableLanguages?: { slug?: string; code: string; label?: string }[];
}

export function FilterBar({
  filters,
  onChange,
  availableGenres = [
    { slug: "action", name: "Action" },
    { slug: "animation", name: "Animation" },
    { slug: "comedy", name: "Comedy" },
    { slug: "drama", name: "Drama" },
    { slug: "fantasy", name: "Fantasy" },
    { slug: "sci-fi", name: "Sci-Fi" },
    { slug: "romance", name: "Romance" },
    { slug: "thriller", name: "Thriller" },
  ],
  availableMoods = [
    { slug: "feel-good", name: "Feel-Good" },
    { slug: "mind-bending", name: "Mind-Bending" },
    { slug: "emotional", name: "Emotional" },
    { slug: "tense", name: "Tense" },
    { slug: "dark-gritty", name: "Dark & Gritty" },
    { slug: "funny", name: "Funny" },
  ],
  availableLanguages = [
    { code: "en", label: "English" },
    { code: "ja", label: "Japanese" },
    { code: "hi", label: "Hindi" },
    { code: "ko", label: "Korean" },
  ],
}: FilterBarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeCount = Object.values(filters).filter(Boolean).length;

  const handleTypeSelect = (typeVal?: string) => {
    onChange({ ...filters, type: filters.type === typeVal ? undefined : typeVal });
  };

  const handleGenreSelect = (slug?: string) => {
    onChange({ ...filters, genre: filters.genre === slug ? undefined : slug });
  };

  const handleMoodSelect = (slug?: string) => {
    onChange({ ...filters, mood: filters.mood === slug ? undefined : slug });
  };

  const handleLanguageSelect = (val?: string) => {
    const nextLang = val || undefined;
    onChange({
      ...filters,
      language: filters.language === nextLang ? undefined : nextLang,
      languageKind:
        filters.language === nextLang || !nextLang ? undefined : filters.languageKind,
    });
  };

  const handleLanguageKindSelect = (kind?: string) => {
    const normalized =
      kind === "original" || kind === "audio" || kind === "subtitle" ? kind : undefined;
    onChange({ ...filters, languageKind: normalized });
  };

  const handleYearSelect = (year?: number) => {
    onChange({ ...filters, year: filters.year === year ? undefined : year });
  };

  const handleReset = () => {
    onChange({});
  };

  const yearOptions = [
    { label: "2024+", value: 2024 },
    { label: "2020-23", value: 2022 },
    { label: "2010s", value: 2016 },
    { label: "2000s", value: 2005 },
  ];

  return (
    <div className="w-full flex flex-col gap-3">
      {/* Desktop Filter Row / Mobile Trigger */}
      <div className="flex items-center justify-between gap-3">
        {/* Horizontal Chips Bar (visible on md+) */}
        <div className="hidden md:flex flex-wrap items-center gap-2 text-xs">
          {/* Quick Genres */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-muted font-medium text-[11px] uppercase tracking-wider mr-1">
              Genre:
            </span>
            {availableGenres.slice(0, 6).map((g) => {
              const isSelected = filters.genre === g.slug;
              return (
                <button
                  key={g.slug}
                  type="button"
                  onClick={() => handleGenreSelect(g.slug)}
                  className={cn(
                    "px-2.5 py-1 rounded-chip border text-xs font-medium transition-colors",
                    isSelected
                      ? "bg-accent text-accent-ink border-accent font-semibold shadow-sm"
                      : "bg-surface text-text border-border hover:border-accent/50"
                  )}
                >
                  {g.name}
                </button>
              );
            })}
          </div>

          <div className="h-4 w-px bg-border mx-1" />

          {/* Quick Moods */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-muted font-medium text-[11px] uppercase tracking-wider mr-1">
              Mood:
            </span>
            {availableMoods.slice(0, 4).map((m) => {
              const isSelected = filters.mood === m.slug;
              return (
                <button
                  key={m.slug}
                  type="button"
                  onClick={() => handleMoodSelect(m.slug)}
                  className={cn(
                    "px-2.5 py-1 rounded-chip border text-xs font-medium transition-colors",
                    isSelected
                      ? "bg-accent text-accent-ink border-accent font-semibold shadow-sm"
                      : "bg-surface text-text border-border hover:border-accent/50"
                  )}
                >
                  {m.name}
                </button>
              );
            })}
          </div>

          {/* Language Dropdown + Track Kind */}
          {availableLanguages.length > 0 && (
            <>
              <div className="h-4 w-px bg-border mx-1" />
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="catalog-language-filter"
                  className="text-muted font-medium text-[11px] uppercase tracking-wider"
                >
                  Language:
                </label>
                <select
                  id="catalog-language-filter"
                  value={filters.language || ""}
                  onChange={(e) =>
                    onChange({
                      ...filters,
                      language: e.target.value || undefined,
                      languageKind: e.target.value ? filters.languageKind : undefined,
                    })
                  }
                  className="h-7 px-2 rounded-chip border border-border bg-surface text-xs text-text focus:outline-none focus:border-accent"
                >
                  <option value="">All Languages</option>
                  {availableLanguages.map((l) => {
                    const val = l.slug || l.code;
                    return (
                      <option key={val} value={val}>
                        {l.label || l.code.toUpperCase()}
                      </option>
                    );
                  })}
                </select>
                {filters.language && (
                  <select
                    aria-label="Language track type"
                    value={filters.languageKind || ""}
                    onChange={(e) => handleLanguageKindSelect(e.target.value)}
                    className="h-7 px-2 rounded-chip border border-border bg-surface text-xs text-text focus:outline-none focus:border-accent"
                  >
                    <option value="">Any Track</option>
                    <option value="original">Original</option>
                    <option value="audio">Audio / Dubbed</option>
                    <option value="subtitle">Subtitles</option>
                  </select>
                )}
              </div>
            </>
          )}

          {/* Reset Filters button if any active */}
          {activeCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-chip text-xs text-muted hover:text-text hover:bg-surface-2 transition-colors ml-auto"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Mobile Filter Button */}
        <div className="flex md:hidden items-center justify-between w-full">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-ctl border border-border bg-surface text-xs font-medium text-text hover:bg-surface-2 transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-accent" />
            <span>Filters</span>
            {activeCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-accent text-accent-ink text-[10px] font-bold flex items-center justify-center">
                {activeCount}
              </span>
            )}
          </button>

          {activeCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="text-xs text-muted hover:text-text font-medium"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Mobile Drawer Backdrop & Modal */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-bg/80 backdrop-blur-sm transition-opacity"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer Sheet */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filter Options"
            className="relative w-full max-w-xs h-full bg-surface border-l border-border p-5 flex flex-col gap-6 shadow-2xl overflow-y-auto animate-in slide-in-from-right duration-200"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-accent" />
                <h3 className="font-display font-semibold text-base text-text">
                  Filter Catalog
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close filters"
                className="p-1.5 rounded-ctl text-muted hover:text-text hover:bg-surface-2 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Type Filter */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-text uppercase tracking-wider">
                Type
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "MOVIE", label: "Movies" },
                  { id: "ANIME_MOVIE", label: "Anime Movies" },
                  { id: "TV_SERIES", label: "TV Series" },
                  { id: "ANIME_SERIES", label: "Anime Series" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleTypeSelect(t.id)}
                    className={cn(
                      "px-2.5 py-1 rounded-chip border text-xs font-medium transition-colors",
                      filters.type === t.id
                        ? "bg-accent text-accent-ink border-accent font-semibold"
                        : "bg-surface-2 text-text border-border"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Genre Filter */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-text uppercase tracking-wider">
                Genre
              </span>
              <div className="flex flex-wrap gap-1.5">
                {availableGenres.map((g) => (
                  <button
                    key={g.slug}
                    type="button"
                    onClick={() => handleGenreSelect(g.slug)}
                    className={cn(
                      "px-2.5 py-1 rounded-chip border text-xs font-medium transition-colors",
                      filters.genre === g.slug
                        ? "bg-accent text-accent-ink border-accent font-semibold"
                        : "bg-surface-2 text-text border-border"
                    )}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Mood Filter */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-text uppercase tracking-wider">
                Mood
              </span>
              <div className="flex flex-wrap gap-1.5">
                {availableMoods.map((m) => (
                  <button
                    key={m.slug}
                    type="button"
                    onClick={() => handleMoodSelect(m.slug)}
                    className={cn(
                      "px-2.5 py-1 rounded-chip border text-xs font-medium transition-colors",
                      filters.mood === m.slug
                        ? "bg-accent text-accent-ink border-accent font-semibold"
                        : "bg-surface-2 text-text border-border"
                    )}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Language Filter */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-text uppercase tracking-wider">
                Language
              </span>
              <div className="flex flex-wrap gap-1.5">
                {availableLanguages.map((l) => {
                  const val = l.slug || l.code;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handleLanguageSelect(val)}
                      className={cn(
                        "px-2.5 py-1 rounded-chip border text-xs font-medium transition-colors",
                        filters.language === val
                          ? "bg-accent text-accent-ink border-accent font-semibold"
                          : "bg-surface-2 text-text border-border"
                      )}
                    >
                      {l.label || l.code.toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Actions */}
            <div className="mt-auto pt-4 border-t border-border flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="flex-1 py-2 rounded-ctl border border-border bg-surface text-xs font-medium text-text hover:bg-surface-2 transition-colors"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex-1 py-2 rounded-ctl bg-accent text-accent-ink text-xs font-semibold hover:opacity-95 transition-opacity"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
