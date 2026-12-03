"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Globe, Search, Smile, Tags, X } from "lucide-react";

export interface TaxonomyOption {
  id: string;
  name: string;
  slug: string;
  code?: string | null;
  count?: number;
}

export type GenreOption = TaxonomyOption;

interface TaxonomyMultiSelectProps {
  taxonomy?: "genres" | "moods" | "languages";
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  label?: string;
}

export function TaxonomyMultiSelect({
  taxonomy = "genres",
  selectedIds,
  onChange,
  label,
}: TaxonomyMultiSelectProps) {
  const isMoods = taxonomy === "moods";
  const isLanguages = taxonomy === "languages";
  const singular = isMoods ? "mood" : isLanguages ? "language" : "genre";
  const plural = isMoods ? "moods" : isLanguages ? "languages" : "genres";
  const resolvedLabel = label ?? (isMoods ? "Moods" : isLanguages ? "Languages" : "Genres");

  const [options, setOptions] = useState<TaxonomyOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    async function loadTaxonomies() {
      setLoading(true);
      try {
        const res = await fetch("/api/v1/admin/taxonomy", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const list = isMoods ? data.moods : isLanguages ? data.languages : data.genres;
          if (active) {
            setOptions(Array.isArray(list) ? list : []);
          }
        }
      } catch {
        // Keep empty options
      } finally {
        if (active) setLoading(false);
      }
    }
    loadTaxonomies();
    return () => {
      active = false;
    };
  }, [isMoods, isLanguages]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const optionMap = useMemo(() => {
    const map = new Map<string, TaxonomyOption>();
    for (const opt of options) map.set(opt.id, opt);
    return map;
  }, [options]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const filteredOptions = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return options;
    return options.filter(
      (item) =>
        item.name.toLowerCase().includes(term) ||
        item.slug.toLowerCase().includes(term)
    );
  }, [options, search]);

  const toggleId = (id: string) => {
    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const Icon = isMoods ? Smile : isLanguages ? Globe : Tags;

  return (
    <div ref={containerRef} className="relative flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-text flex items-center gap-1.5">
          <Icon className="w-3.5 h-3.5 text-accent" />
          <span>{resolvedLabel}</span>
        </label>
        {selectedIds.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[11px] text-muted hover:text-text underline"
          >
            Clear all ({selectedIds.length})
          </button>
        )}
      </div>

      {/* Selected Chips */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedIds.map((id) => {
            const item = optionMap.get(id);
            const display = item?.name || id;
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-chip bg-accent/15 border border-accent/40 text-accent text-[11px] font-medium"
              >
                <span>{display}</span>
                <button
                  type="button"
                  onClick={() => toggleId(id)}
                  aria-label={`Remove ${display}`}
                  className="hover:text-text rounded-full p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {/* Dropdown Trigger */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-left text-xs text-text flex items-center justify-between hover:border-accent/60 transition-colors"
      >
        <span className="text-muted">
          {loading
            ? `Loading ${plural}...`
            : selectedIds.length > 0
              ? `${selectedIds.length} ${selectedIds.length === 1 ? singular : plural} selected`
              : `Select ${plural}...`}
        </span>
        <ChevronDown className="w-4 h-4 text-muted" />
      </button>

      {/* Searchable Dropdown */}
      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-card border border-border bg-surface shadow-xl p-2 flex flex-col gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${plural}...`}
              className="w-full h-8 pl-8 pr-2.5 rounded-ctl bg-surface-2 border border-border text-xs text-text placeholder:text-faint focus:outline-none focus:border-accent"
            />
          </div>

          <div className="max-h-48 overflow-y-auto flex flex-col gap-0.5">
            {loading ? (
              <div className="py-4 text-center text-xs text-muted">Loading {plural}...</div>
            ) : filteredOptions.length === 0 ? (
              <div className="py-4 text-center text-xs text-muted">
                {options.length === 0
                  ? `No ${plural} available. Add ${plural} in Admin → Taxonomy first.`
                  : `No matching ${plural} found.`}
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = selectedSet.has(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleId(opt.id)}
                    className={`w-full px-2.5 py-1.5 rounded-ctl text-xs flex items-center justify-between transition-colors ${
                      isSelected
                        ? "bg-accent/15 text-accent font-medium"
                        : "text-text hover:bg-surface-2"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center ${
                          isSelected
                            ? "bg-accent border-accent text-accent-ink"
                            : "border-border bg-surface-2"
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                      </span>
                      <span>{opt.name}</span>
                    </span>
                    {typeof opt.count === "number" && (
                      <span className="text-[10px] text-muted tabular-nums">{opt.count}</span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function GenreMultiSelect(props: Omit<TaxonomyMultiSelectProps, "taxonomy">) {
  return <TaxonomyMultiSelect taxonomy="genres" {...props} />;
}

export function MoodMultiSelect(props: Omit<TaxonomyMultiSelectProps, "taxonomy">) {
  return <TaxonomyMultiSelect taxonomy="moods" {...props} />;
}

export function LanguageMultiSelect(props: Omit<TaxonomyMultiSelectProps, "taxonomy">) {
  return <TaxonomyMultiSelect taxonomy="languages" {...props} />;
}
