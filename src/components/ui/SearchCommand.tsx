"use client";

import { useEffect, useRef } from "react";
import { Search } from "lucide-react";

interface SearchCommandProps {
  onSearch?: (query: string) => void;
  placeholder?: string;
}

export function SearchCommand({
  placeholder = "Search movies, anime, series...",
}: SearchCommandProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="relative flex-1 max-w-md w-full">
      <div className="relative flex items-center">
        <Search className="absolute left-3 w-4 h-4 text-muted pointer-events-none" />
        <input
          ref={inputRef}
          type="search"
          placeholder={placeholder}
          className="w-full h-10 pl-9 pr-10 rounded-field bg-surface-2 border border-border text-text placeholder:text-faint text-sm focus:outline-none focus:border-accent transition-colors"
        />
        <div className="absolute right-2.5 flex items-center pointer-events-none">
          <kbd className="px-1.5 py-0.5 text-[11px] font-medium text-faint bg-surface border border-border rounded">
            /
          </kbd>
        </div>
      </div>
    </div>
  );
}
