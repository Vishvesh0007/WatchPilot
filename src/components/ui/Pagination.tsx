"use client";

import { ChevronLeft, ChevronRight, ChevronsRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  // Generate numbered pages with ellipsis
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const delta = 1; // Number of pages to show around current page

    const left = Math.max(2, page - delta);
    const right = Math.min(totalPages - 1, page + delta);

    pages.push(1);

    if (left > 2) {
      pages.push("...");
    }

    for (let i = left; i <= right; i++) {
      pages.push(i);
    }

    if (right < totalPages - 1) {
      pages.push("...");
    }

    if (totalPages > 1) {
      pages.push(totalPages);
    }

    return pages;
  };

  const pages = getPageNumbers();

  return (
    <nav
      aria-label="Pagination Navigation"
      className={cn("flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 my-6", className)}
    >
      {/* Prev Button */}
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Go to previous page"
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-ctl border border-border bg-surface text-xs font-medium text-text disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-2 hover:border-border-strong transition-colors"
      >
        <ChevronLeft className="w-4 h-4" />
        <span className="hidden sm:inline">Prev</span>
      </button>

      {/* Numbered Page Buttons */}
      <div className="flex items-center gap-1">
        {pages.map((p, idx) => {
          if (p === "...") {
            return (
              <span
                key={`ellipsis-${idx}`}
                className="w-8 h-8 flex items-center justify-center text-xs text-muted select-none"
              >
                …
              </span>
            );
          }

          const pageNum = Number(p);
          const isActive = pageNum === page;

          return (
            <button
              key={pageNum}
              type="button"
              onClick={() => onPageChange(pageNum)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "w-8 h-8 rounded-ctl text-xs font-medium transition-colors flex items-center justify-center tabular-nums",
                isActive
                  ? "bg-accent text-accent-ink font-semibold shadow-sm"
                  : "bg-surface border border-border text-text hover:bg-surface-2 hover:border-accent/50"
              )}
            >
              {pageNum}
            </button>
          );
        })}
      </div>

      {/* Next Button */}
      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Go to next page"
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-ctl border border-border bg-surface text-xs font-medium text-text disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-2 hover:border-border-strong transition-colors"
      >
        <span className="hidden sm:inline">Next</span>
        <ChevronRight className="w-4 h-4" />
      </button>

      {/* Jump to Last (when not already on the last page) */}
      {page < totalPages && (
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          aria-label={`Jump to last page (${totalPages})`}
          title={`Jump to last page (${totalPages})`}
          className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-ctl border border-border bg-surface text-xs font-medium text-muted hover:text-text hover:bg-surface-2 transition-colors"
        >
          <span>Last</span>
          <ChevronsRight className="w-3.5 h-3.5" />
        </button>
      )}
    </nav>
  );
}
