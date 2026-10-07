"use client";

import { LayoutGrid, Grid3X3 } from "lucide-react";
import { cn } from "@/lib/utils";

interface DensityToggleProps {
  density: "comfortable" | "compact";
  onChange: (density: "comfortable" | "compact") => void;
}

export function DensityToggle({ density, onChange }: DensityToggleProps) {
  return (
    <div
      role="group"
      aria-label="Grid density selector"
      className="inline-flex items-center rounded-ctl border border-border bg-surface p-0.5"
    >
      <button
        type="button"
        onClick={() => onChange("comfortable")}
        className={cn(
          "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-[8px] transition-colors",
          density === "comfortable"
            ? "bg-surface-2 text-text shadow-sm"
            : "text-muted hover:text-text"
        )}
        title="Comfortable density (larger posters and availability details)"
      >
        <LayoutGrid className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Comfortable</span>
      </button>

      <button
        type="button"
        onClick={() => onChange("compact")}
        className={cn(
          "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-[8px] transition-colors",
          density === "compact"
            ? "bg-surface-2 text-text shadow-sm"
            : "text-muted hover:text-text"
        )}
        title="Compact density (more titles per screen)"
      >
        <Grid3X3 className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Compact</span>
      </button>
    </div>
  );
}
