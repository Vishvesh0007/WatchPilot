import { brand } from "@/config/brand";
import { MediaCardSkeleton } from "@/components/ui/Skeleton";
import { Sparkles, Compass, Clock, Clapperboard } from "lucide-react";

export default function HomePage() {
  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-10">
      {/* Hero / Decision Strip Banner Shell */}
      <section
        aria-label="Decision Strip Preview"
        className="w-full rounded-dialog border border-border bg-surface p-6 sm:p-8 flex flex-col gap-6 relative overflow-hidden"
      >
        <div className="flex flex-col gap-2 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-chip bg-accent/10 border border-accent/20 text-accent text-xs font-medium w-fit">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Decision Strip</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
            Stop scrolling. Start watching.
          </h1>
          <p className="text-sm text-muted">
            Tell us your mood and available time. We find the single best title and where to watch it legally.
          </p>
        </div>

        {/* Decision Strip Interactive Shell */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <div className="flex items-center gap-2 text-xs text-muted font-medium">
            <Compass className="w-4 h-4 text-accent" />
            <span>I feel:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {["Funny", "Tense", "Emotional", "Mind-Bending", "Lighthearted"].map((mood) => (
              <button
                key={mood}
                className="px-3 py-1.5 text-xs font-medium rounded-chip border border-border bg-surface-2 text-text hover:border-accent hover:text-accent transition-colors"
              >
                {mood}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs text-muted font-medium ml-0 sm:ml-4">
            <Clock className="w-4 h-4 text-cue" />
            <span>I have:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {["90 min", "2 hours", "Anytime"].map((time) => (
              <button
                key={time}
                className="px-3 py-1.5 text-xs font-medium rounded-chip border border-border bg-surface-2 text-text hover:border-cue hover:text-cue transition-colors"
              >
                {time}
              </button>
            ))}
          </div>

          <button className="sm:ml-auto px-5 py-2 text-xs font-semibold rounded-ctl bg-accent text-accent-ink hover:opacity-95 transition-opacity">
            Find me something
          </button>
        </div>
      </section>

      {/* Trending Rail Shell */}
      <section aria-label="Trending Catalog Shell" className="flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Clapperboard className="w-4 h-4 text-accent" />
            <h2 className="font-display font-semibold text-base sm:text-lg text-text">
              Trending Releases (Sprint 1 Preview)
            </h2>
          </div>
          <span className="text-xs text-faint">Catalog index loading...</span>
        </div>

        {/* Skeleton Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 sm:gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <MediaCardSkeleton key={i} />
          ))}
        </div>
      </section>
    </div>
  );
}
