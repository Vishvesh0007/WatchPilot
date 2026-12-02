"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Search, Loader2, Star, ArrowRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface Suggestion {
  id: string;
  title: string;
  type: string;
  year: number | null;
  posterUrl: string | null;
  rating: number | null;
}

interface SearchCommandProps {
  onSearch?: (query: string) => void;
  placeholder?: string;
  className?: string;
}

export function SearchCommand({
  onSearch,
  placeholder = "Search movies, anime, series...",
  className,
}: SearchCommandProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);

  // Focus on "/" keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced suggestion fetch
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/search/suggest?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.suggestions || []);
          setIsOpen(true);
        }
      } catch {
        setSuggestions([]);
      } finally {
        setIsLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setIsOpen(false);
    if (selectedIndex >= 0 && suggestions[selectedIndex]) {
      router.push(`/title/${suggestions[selectedIndex].id}`);
    } else if (onSearch) {
      onSearch(trimmed);
    } else {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || !suggestions.length) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={cn("relative flex-1 max-w-md w-full", className)}>
      <form onSubmit={handleSubmit} className="relative flex items-center">
        <Search className="absolute left-3 w-4 h-4 text-muted pointer-events-none" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={isOpen && suggestions.length > 0}
          aria-autocomplete="list"
          aria-controls="search-suggestions-list"
          aria-haspopup="listbox"
          aria-activedescendant={
            selectedIndex >= 0 && suggestions[selectedIndex]
              ? `search-suggestion-${suggestions[selectedIndex].id}`
              : undefined
          }
          className="w-full h-11 sm:h-12 pl-10 pr-14 rounded-field bg-surface-2 border border-border text-text placeholder:text-faint text-sm focus:outline-none focus:border-accent transition-colors"
        />

        <div className="absolute right-2.5 flex items-center gap-1">
          {isLoading && <Loader2 className="w-3.5 h-3.5 text-muted animate-spin" />}
          {query && !isLoading && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                setSuggestions([]);
                setIsOpen(false);
                inputRef.current?.focus();
              }}
              className="p-1 text-muted hover:text-text rounded"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[11px] font-medium text-faint bg-surface border border-border rounded pointer-events-none">
            /
          </kbd>
        </div>
      </form>

      {/* Autocomplete Suggestions Dropdown */}
      {isOpen && suggestions.length > 0 && (
        <div
          id="search-suggestions-list"
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-dialog border border-border bg-surface p-1.5 shadow-xl flex flex-col gap-0.5 max-h-80 overflow-y-auto"
        >
          {suggestions.map((item, index) => {
            const isSelected = selectedIndex === index;
            return (
              <button
                key={item.id}
                id={`search-suggestion-${item.id}`}
                role="option"
                aria-selected={isSelected}
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  router.push(`/title/${item.id}`);
                }}
                className={cn(
                  "flex items-center gap-3 p-2 rounded-card text-left transition-colors w-full",
                  isSelected ? "bg-surface-2 border-border" : "hover:bg-surface-2"
                )}
              >
                {/* Mini Poster */}
                <div className="relative w-8 h-12 rounded overflow-hidden bg-surface-3 flex-shrink-0">
                  {item.posterUrl ? (
                    <Image
                      src={item.posterUrl}
                      alt={`${item.title} poster`}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[8px] text-faint">
                      N/A
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <span className="text-xs font-semibold text-text truncate block">
                    {item.title}
                  </span>
                  <div className="flex items-center gap-1.5 text-[11px] text-muted mt-0.5">
                    {item.year && <span>{item.year}</span>}
                    {item.year && <span>·</span>}
                    <span>{item.type.replace("_", " ")}</span>
                    {item.rating && (
                      <>
                        <span>·</span>
                        <span className="flex items-center gap-0.5 text-accent font-medium tabular-nums">
                          <Star className="w-2.5 h-2.5 fill-accent" />
                          {item.rating.toFixed(1)}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <ArrowRight className="w-3.5 h-3.5 text-muted flex-shrink-0 ml-1 opacity-0 group-hover:opacity-100" />
              </button>
            );
          })}

          {/* Direct Search query link */}
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              router.push(`/search?q=${encodeURIComponent(query.trim())}`);
            }}
            className="mt-1 pt-1.5 border-t border-border/60 text-xs text-accent hover:underline flex items-center justify-center py-1 font-medium"
          >
            See all results for &ldquo;{query}&rdquo; →
          </button>
        </div>
      )}
    </div>
  );
}
