"use client";

import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface SortTabsProps {
  currentSort: "recent" | "viewed" | "trending" | "random";
  onSortChange: (sort: "recent" | "viewed" | "trending" | "random") => void;
  onSurpriseMe?: () => void;
}

export function SortTabs({ currentSort, onSortChange, onSurpriseMe }: SortTabsProps) {
  const tabs = [
    { id: "trending", label: "Trending" },
    { id: "recent", label: "Recent" },
    { id: "viewed", label: "Most Viewed" },
  ] as const;

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <div className="flex rounded-ctl bg-surface border border-border p-0.5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSortChange(tab.id)}
            className={cn(
              "px-3 py-1.5 font-medium rounded-[8px] transition-colors",
              currentSort === tab.id
                ? "bg-surface-2 text-text font-semibold shadow-sm"
                : "text-muted hover:text-text"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {onSurpriseMe && (
        <button
          type="button"
          onClick={onSurpriseMe}
          className="px-3 py-1.5 rounded-ctl border border-border bg-surface text-text hover:bg-surface-2 inline-flex items-center gap-1.5 font-medium transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-accent" />
          <span>Surprise me</span>
        </button>
      )}
    </div>
  );
}
