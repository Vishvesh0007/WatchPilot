"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { brand } from "@/config/brand";
import { SearchCommand } from "./SearchCommand";
import { ThemeToggle } from "./ThemeToggle";
import { Film, User, Sparkles, Search, Bookmark, PlusCircle } from "lucide-react";

export function Header() {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-bg/95 backdrop-blur-md">
      {/* Top utility row */}
      <div className="relative w-full px-[clamp(20px,4.5vw,80px)] h-16 flex items-center justify-between gap-3">
        {/* Brand Logo (Left) */}
        <Link
          href="/"
          className="flex items-center gap-2.5 font-display font-semibold text-lg text-text tracking-tight hover:opacity-90 transition-opacity shrink-0"
        >
          <div className="w-8 h-8 rounded-ctl bg-accent flex items-center justify-center text-accent-ink shadow-sm">
            <Film className="w-4 h-4" />
          </div>
          <span>{brand.name}</span>
        </Link>

        {/* Global Search Bar (Exact 50vw Viewport Center on lg+) */}
        <div
          data-testid="navbar-search-desktop"
          className="hidden lg:block lg:absolute lg:left-1/2 lg:-translate-x-1/2 lg:w-[min(460px,34vw)] lg:max-w-[480px] lg:min-w-[320px]"
        >
          <SearchCommand />
        </div>

        {/* Right utility buttons */}
        <div className="ml-auto flex items-center gap-2 sm:gap-2.5 shrink-0">
          <Link
            href="/search"
            className="sm:hidden p-2 rounded-ctl border border-border text-muted hover:text-text hover:bg-surface-2 transition-colors"
            aria-label="Search catalog"
          >
            <Search className="w-4 h-4" />
          </Link>

          <Link
            href="/watchlist"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-ctl border border-border text-text hover:bg-surface-2 transition-colors"
            title="Your saved watchlist"
          >
            <Bookmark className="w-3.5 h-3.5 text-accent" />
            <span>Watchlist</span>
          </Link>

          <Link
            href="/surprise"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-ctl border border-border text-text hover:bg-surface-2 transition-colors"
            title="Pick a random verified title"
          >
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            <span>Surprise me</span>
          </Link>

          <ThemeToggle />

          <Link
            href="/profile"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-ctl bg-surface-2 hover:bg-surface-3 text-text border border-border transition-colors"
            title="Your taste profile & preferences"
          >
            <User className="w-3.5 h-3.5 text-muted" />
            <span>Profile</span>
          </Link>
        </div>
      </div>

      {/* Mobile & tablet dedicated centered search row */}
      <div className="lg:hidden px-5 sm:px-6 pb-3 flex justify-center">
        <div className="w-full max-w-[480px]">
          <SearchCommand />
        </div>
      </div>

      {/* Primary category nav bar */}
      <nav aria-label="Main Navigation" className="border-t border-border/40 bg-surface/40">
        <div className="w-full px-[clamp(20px,4.5vw,80px)] h-10 flex items-center sm:justify-center gap-6 overflow-x-auto text-xs font-medium text-muted">
          <Link
            href="/"
            aria-current={isActive("/") ? "page" : undefined}
            className={`nav-var-link hover:text-accent ${isActive("/") ? "text-accent" : "text-muted"}`}
          >
            Home
          </Link>
          <Link
            href="/movies"
            aria-current={isActive("/movies") ? "page" : undefined}
            className={`nav-var-link hover:text-accent ${isActive("/movies") ? "text-accent" : ""}`}
          >
            Movies
          </Link>
          <Link
            href="/series"
            aria-current={isActive("/series") ? "page" : undefined}
            className={`nav-var-link hover:text-accent ${isActive("/series") ? "text-accent" : ""}`}
          >
            Series
          </Link>
          <Link
            href="/anime"
            aria-current={isActive("/anime") ? "page" : undefined}
            className={`nav-var-link hover:text-accent ${isActive("/anime") ? "text-accent" : ""}`}
          >
            Anime
          </Link>
          <Link
            href="/genres"
            aria-current={isActive("/genres") || isActive("/genre") ? "page" : undefined}
            className={`nav-var-link hover:text-accent ${isActive("/genres") || isActive("/genre") ? "text-accent" : ""}`}
          >
            Genres
          </Link>
          <Link
            href="/moods"
            aria-current={isActive("/moods") || isActive("/mood") ? "page" : undefined}
            className={`nav-var-link hover:text-accent ${isActive("/moods") || isActive("/mood") ? "text-accent" : ""}`}
          >
            Moods
          </Link>
          <Link
            href="/watchlist"
            aria-current={isActive("/watchlist") ? "page" : undefined}
            className={`nav-var-link sm:hidden hover:text-accent ${isActive("/watchlist") ? "text-accent" : ""}`}
          >
            Watchlist
          </Link>
          <Link
            href="/suggest"
            aria-current={isActive("/suggest") ? "page" : undefined}
            className={`nav-var-link hover:text-accent inline-flex items-center gap-1 ${isActive("/suggest") ? "text-accent" : ""}`}
          >
            <PlusCircle className="w-3 h-3 text-accent" />
            <span>Suggest Title</span>
          </Link>
        </div>
      </nav>
    </header>
  );
}
