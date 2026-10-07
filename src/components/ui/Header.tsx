"use client";

import Link from "next/link";
import { brand } from "@/config/brand";
import { SearchCommand } from "./SearchCommand";
import { ThemeToggle } from "./ThemeToggle";
import { Film, User, Sparkles, Search, Bookmark, PlusCircle } from "lucide-react";

export function Header() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-bg/95 backdrop-blur-md">
      {/* Top utility row */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link
          href="/"
          className="flex items-center gap-2.5 font-display font-semibold text-lg text-text tracking-tight hover:opacity-90 transition-opacity"
        >
          <div className="w-8 h-8 rounded-ctl bg-accent flex items-center justify-center text-accent-ink shadow-sm">
            <Film className="w-4 h-4" />
          </div>
          <span>{brand.name}</span>
        </Link>

        {/* Global Search Bar */}
        <div className="hidden sm:flex flex-1 justify-center px-4">
          <SearchCommand />
        </div>

        {/* Right utility buttons */}
        <div className="flex items-center gap-2">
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

      {/* Primary category nav bar */}
      <nav aria-label="Main Navigation" className="border-t border-border/40 bg-surface/40">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center gap-6 overflow-x-auto text-xs font-medium text-muted">
          <Link href="/" className="text-text hover:text-accent transition-colors">
            Home
          </Link>
          <Link href="/movies" className="hover:text-text transition-colors">
            Movies
          </Link>
          <Link href="/series" className="hover:text-text transition-colors">
            Series
          </Link>
          <Link href="/anime" className="hover:text-text transition-colors">
            Anime
          </Link>
          <Link href="/genres" className="hover:text-text transition-colors">
            Genres
          </Link>
          <Link href="/moods" className="hover:text-text transition-colors">
            Moods
          </Link>
          <Link href="/watchlist" className="sm:hidden hover:text-text transition-colors">
            Watchlist
          </Link>
          <Link href="/suggest" className="hover:text-accent transition-colors inline-flex items-center gap-1">
            <PlusCircle className="w-3 h-3 text-accent" />
            <span>Suggest Title</span>
          </Link>
        </div>
      </nav>
    </header>
  );
}
