import Link from "next/link";
import { Film, Search, Home, Compass } from "lucide-react";
import { brand } from "@/config/brand";

const POPULAR_DISCOVERIES = [
  { label: "Action", href: "/genre/action" },
  { label: "Anime", href: "/anime" },
  { label: "Sci-Fi", href: "/genre/sci-fi" },
  { label: "Mind-Bending", href: "/mood/mind-bending" },
  { label: "Movies", href: "/movies" },
  { label: "Series", href: "/series" },
];

export default function NotFound() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-16 sm:py-24 max-w-2xl mx-auto gap-8">
      {/* Icon */}
      <div className="w-20 h-20 rounded-dialog bg-surface-2 border border-border flex items-center justify-center text-accent shadow-sm">
        <Film className="w-10 h-10 opacity-80" />
      </div>

      {/* Copy */}
      <div className="flex flex-col gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-accent">
          404 · Page Not Found
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
          Lost in the Projection Booth
        </h1>
        <p className="text-sm text-muted max-w-md mx-auto leading-relaxed">
          The title, collection, or route you requested doesn&apos;t exist or may have been moved. Let&apos;s get you back to discovering something great to watch.
        </p>
      </div>

      {/* Search Bar Shortcut */}
      <form
        action="/search"
        method="GET"
        className="w-full max-w-md relative flex items-center"
      >
        <Search className="absolute left-3.5 w-4 h-4 text-muted pointer-events-none" />
        <input
          type="search"
          name="q"
          placeholder="Search movies, anime, or series..."
          className="w-full h-11 pl-10 pr-24 rounded-field bg-surface-2 border border-border text-text placeholder:text-faint text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all"
        />
        <button
          type="submit"
          className="absolute right-1.5 px-3 py-1.5 text-xs font-semibold rounded-ctl bg-accent text-accent-ink hover:opacity-90 transition-opacity"
        >
          Search
        </button>
      </form>

      {/* Popular Jump Links */}
      <div className="flex flex-col items-center gap-2.5">
        <span className="text-xs text-muted flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5 text-accent" />
          <span>Or explore popular categories:</span>
        </span>
        <div className="flex flex-wrap justify-center gap-2">
          {POPULAR_DISCOVERIES.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="px-3 py-1 rounded-chip border border-border bg-surface-2 text-text hover:border-accent hover:text-accent text-xs font-medium transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Primary Navigation Fallbacks */}
      <div className="flex items-center gap-3 pt-2">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-ctl bg-accent text-accent-ink hover:opacity-90 transition-opacity"
        >
          <Home className="w-3.5 h-3.5" />
          <span>Return Home</span>
        </Link>
        <Link
          href={brand.links.suggest}
          className="px-4 py-2 text-xs font-medium rounded-ctl border border-border bg-surface-2 text-text hover:bg-surface-3 transition-colors"
        >
          Suggest Missing Title
        </Link>
      </div>
    </div>
  );
}
