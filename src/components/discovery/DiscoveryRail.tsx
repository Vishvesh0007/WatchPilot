"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, Compass, Globe, Sparkles, X, ChevronRight, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { getLanguageDisplayName } from "@/modules/media/language-utils";

export interface TaxonomyItem {
  slug?: string;
  code?: string;
  name?: string;
  count: number;
}

interface DiscoveryRailProps {
  genres: TaxonomyItem[];
  languages: TaxonomyItem[];
  moods?: TaxonomyItem[];
  activeGenre?: string;
  activeLanguage?: string;
  activeMood?: string;
  onGenreSelect?: (slug: string) => void;
  onLanguageSelect?: (code: string) => void;
}

export function DiscoveryRail({
  genres = [],
  languages = [],
  moods = [],
  activeGenre,
  activeLanguage,
  activeMood,
  onGenreSelect,
  onLanguageSelect,
}: DiscoveryRailProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  const term = searchTerm.toLowerCase().trim();

  const filteredGenres = genres.filter(
    (g) => !term || (g.name || g.slug || "").toLowerCase().includes(term)
  );

  const filteredLanguages = languages.filter(
    (l) =>
      !term ||
      (l.name || "").toLowerCase().includes(term) ||
      (l.slug || "").toLowerCase().includes(term) ||
      (l.code || "").toLowerCase().includes(term)
  );

  const filteredMoods = moods.filter(
    (m) => !term || (m.name || m.slug || "").toLowerCase().includes(term)
  );

  const railContent = (
    <div className="flex flex-col gap-6 w-full text-xs">
      {/* Search Input within Rail */}
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-muted pointer-events-none" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Filter taxonomies..."
          className="w-full h-8 pl-8 pr-3 rounded-field bg-surface-2 border border-border text-text placeholder:text-faint text-xs focus:outline-none focus:border-accent transition-colors"
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm("")}
            className="absolute right-2 top-2 text-muted hover:text-text"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Genres Section */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-muted font-semibold text-[11px] uppercase tracking-wider px-1">
          <span className="flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 text-accent" />
            <span>Genres</span>
          </span>
          <span className="text-[10px] tabular-nums font-normal">{filteredGenres.length}</span>
        </div>

        <div className="flex flex-col gap-0.5 max-h-56 overflow-y-auto pr-1">
          {filteredGenres.map((g) => {
            const slug = g.slug || "";
            const isSelected = activeGenre === slug;

            return onGenreSelect ? (
              <button
                key={slug}
                type="button"
                onClick={() => {
                  onGenreSelect(slug);
                  setMobileOpen(false);
                }}
                className={cn(
                  "flex items-center justify-between px-2.5 py-1.5 rounded-ctl text-left transition-colors",
                  isSelected
                    ? "bg-accent/15 text-accent font-semibold border border-accent/25"
                    : "text-text hover:bg-surface-2"
                )}
              >
                <span className="truncate">{g.name || slug}</span>
                <span className="text-[10px] text-muted tabular-nums ml-2">{g.count}</span>
              </button>
            ) : (
              <Link
                key={slug}
                href={`/genre/${slug}`}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center justify-between px-2.5 py-1.5 rounded-ctl text-left transition-colors",
                  isSelected
                    ? "bg-accent/15 text-accent font-semibold border border-accent/25"
                    : "text-text hover:bg-surface-2"
                )}
              >
                <span className="truncate">{g.name || slug}</span>
                <span className="text-[10px] text-muted tabular-nums ml-2">{g.count}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Languages Section */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-muted font-semibold text-[11px] uppercase tracking-wider px-1">
          <Link href="/languages" className="flex items-center gap-1.5 hover:text-text transition-colors">
            <Globe className="w-3.5 h-3.5 text-cue" />
            <span>Languages</span>
          </Link>
          <span className="text-[10px] tabular-nums font-normal">{filteredLanguages.length}</span>
        </div>

        {filteredLanguages.length === 0 ? (
          <p className="px-2.5 py-1.5 text-[11px] text-muted">
            {languages.length === 0 ? "No languages available yet." : "No matching languages."}
          </p>
        ) : (
          <div className="flex flex-col gap-0.5 max-h-48 overflow-y-auto pr-1">
            {filteredLanguages.map((l) => {
              const identifier = l.slug || l.code || "";
              const isSelected =
                activeLanguage === identifier ||
                (Boolean(l.code) && activeLanguage === l.code) ||
                (Boolean(l.slug) && activeLanguage === l.slug);

              const label = l.name || getLanguageDisplayName(l.code || identifier);

              return onLanguageSelect ? (
                <button
                  key={identifier || label}
                  type="button"
                  onClick={() => {
                    onLanguageSelect(identifier);
                    setMobileOpen(false);
                  }}
                  className={cn(
                    "flex items-center justify-between px-2.5 py-1.5 rounded-ctl text-left transition-colors",
                    isSelected
                      ? "bg-cue/15 text-cue font-semibold border border-cue/25"
                      : "text-text hover:bg-surface-2"
                  )}
                >
                  <span className="truncate">{label}</span>
                  <span className="text-[10px] text-muted tabular-nums ml-2">{l.count}</span>
                </button>
              ) : (
                <Link
                  key={identifier || label}
                  href={`/language/${identifier}`}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center justify-between px-2.5 py-1.5 rounded-ctl text-left transition-colors",
                    isSelected
                      ? "bg-cue/15 text-cue font-semibold border border-cue/25"
                      : "text-text hover:bg-surface-2"
                  )}
                >
                  <span className="truncate">{label}</span>
                  <span className="text-[10px] text-muted tabular-nums ml-2">{l.count}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Browse By Moods Section */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-muted font-semibold text-[11px] uppercase tracking-wider px-1">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            <span>Moods</span>
          </span>
          <span className="text-[10px] tabular-nums font-normal">{filteredMoods.length}</span>
        </div>

        {filteredMoods.length === 0 ? (
          <p className="px-2.5 py-1.5 text-[11px] text-muted">
            {moods.length === 0 ? "No moods available yet." : "No matching moods."}
          </p>
        ) : (
          <div className="flex flex-col gap-0.5 max-h-56 overflow-y-auto pr-1">
            {filteredMoods.map((m) => {
              const slug = m.slug || "";
              const isSelected = activeMood === slug;

              return (
                <Link
                  key={slug || m.name}
                  href={`/mood/${slug}`}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center justify-between px-2.5 py-1.5 rounded-ctl text-left transition-colors",
                    isSelected
                      ? "bg-accent/15 text-accent font-semibold border border-accent/25"
                      : "text-text hover:bg-surface-2"
                  )}
                >
                  <span className="truncate">{m.name || slug}</span>
                  <span className="text-[10px] text-muted tabular-nums ml-2">{m.count}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Rail (visible at >=1024px) */}
      <aside
        aria-label="Discovery Rail"
        className="hidden lg:flex flex-col w-56 flex-shrink-0 p-4 rounded-card border border-border bg-surface h-fit sticky top-20"
      >
        <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
          <h2 className="font-display font-semibold text-sm text-text">Browse By</h2>
        </div>
        {railContent}
      </aside>

      {/* Mobile Drawer Trigger (visible below 1024px) */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-ctl border border-border bg-surface text-xs font-medium text-text hover:bg-surface-2 transition-colors"
        >
          <Menu className="w-3.5 h-3.5 text-accent" />
          <span>Browse Taxonomies</span>
          <ChevronRight className="w-3.5 h-3.5 text-muted" />
        </button>

        {/* Mobile Drawer Modal */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex">
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-bg/80 backdrop-blur-sm transition-opacity"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />

            {/* Slide-in Sheet */}
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Discovery Categories"
              className="relative w-full max-w-xs h-full bg-surface border-r border-border p-5 flex flex-col gap-5 shadow-2xl overflow-y-auto animate-in slide-in-from-left duration-200"
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h3 className="font-display font-semibold text-base text-text">
                  Browse Catalog
                </h3>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-1.5 rounded-ctl text-muted hover:text-text hover:bg-surface-2 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {railContent}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
