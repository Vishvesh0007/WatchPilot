"use client";

import { useEffect } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global error boundary caught error:", error);
  }, [error]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-16 gap-6">
      <div className="w-16 h-16 rounded-dialog bg-danger/10 border border-danger/30 flex items-center justify-center text-danger">
        <AlertCircle className="w-8 h-8" />
      </div>

      <div className="flex flex-col gap-2 max-w-md">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text">
          Something went wrong
        </h1>
        <p className="text-sm text-muted">
          A client or network error occurred while loading this view. You can retry the request or return to the main catalog.
        </p>
      </div>

      <button
        onClick={() => reset()}
        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-ctl bg-accent text-accent-ink hover:opacity-90 transition-opacity"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Try Again</span>
      </button>
    </div>
  );
}
