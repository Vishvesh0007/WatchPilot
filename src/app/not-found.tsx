import Link from "next/link";
import { Film } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-16 gap-6">
      <div className="w-16 h-16 rounded-dialog bg-surface-2 border border-border flex items-center justify-center text-accent">
        <Film className="w-8 h-8 opacity-80" />
      </div>

      <div className="flex flex-col gap-2 max-w-md">
        <h1 className="font-display text-3xl font-bold tracking-tight text-text">
          Title Not Found (404)
        </h1>
        <p className="text-sm text-muted">
          The page or title you are looking for is not in the catalog. It may have moved or the link may be outdated.
        </p>
      </div>

      <div className="flex gap-3">
        <Link
          href="/"
          className="px-4 py-2 text-xs font-semibold rounded-ctl bg-accent text-accent-ink hover:opacity-90 transition-opacity"
        >
          Return to Catalog
        </Link>
        <Link
          href="/search"
          className="px-4 py-2 text-xs font-medium rounded-ctl border border-border bg-surface-2 text-text hover:bg-surface-3 transition-colors"
        >
          Search Titles
        </Link>
      </div>
    </div>
  );
}
