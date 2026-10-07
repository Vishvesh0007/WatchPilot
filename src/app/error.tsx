"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw, Home, Mail } from "lucide-react";
import { brand } from "@/config/brand";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log error to console/observability
    console.error("Global error boundary caught:", error);
  }, [error]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-16 sm:py-24 max-w-lg mx-auto gap-8">
      {/* Icon */}
      <div className="w-20 h-20 rounded-dialog bg-danger/10 border border-danger/30 flex items-center justify-center text-danger shadow-sm">
        <AlertCircle className="w-10 h-10" />
      </div>

      {/* Copy */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-danger">
          500 · System Error
        </span>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
          Something went wrong
        </h1>
        <p className="text-sm text-muted leading-relaxed">
          We encountered an unexpected issue while rendering this page. You can retry the operation or return to the main catalog.
        </p>
        {error.digest && (
          <p className="text-[11px] text-faint font-mono mt-1">
            Error Reference: {error.digest}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-ctl bg-accent text-accent-ink hover:opacity-90 transition-opacity shadow-sm"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Try Again</span>
        </button>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-ctl border border-border bg-surface-2 text-text hover:bg-surface-3 transition-colors"
        >
          <Home className="w-3.5 h-3.5" />
          <span>Back to Catalog</span>
        </Link>
      </div>

      {/* Support link */}
      <p className="text-xs text-muted flex items-center gap-1.5 pt-4 border-t border-border/60">
        <Mail className="w-3.5 h-3.5 text-cue" />
        <span>Persistent issue? Reach out at </span>
        <a
          href={`mailto:${brand.contactEmail}`}
          className="text-cue hover:underline"
        >
          {brand.contactEmail}
        </a>
      </p>
    </div>
  );
}
