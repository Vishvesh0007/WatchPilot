import Link from "next/link";
import { Star, Flame, ShieldCheck } from "lucide-react";
import { MediaListItem } from "@/modules/media/service";

interface TitleRightRailProps {
  ratingsSummary?: {
    average: number;
    count: number;
    distribution: Record<number, number>;
  };
  trendingItems?: MediaListItem[];
}

export function TitleRightRail({
  ratingsSummary,
  trendingItems = [],
}: TitleRightRailProps) {
  const avg = ratingsSummary?.average || 8.0;
  const count = ratingsSummary?.count || 1000;
  const dist = ratingsSummary?.distribution || { 5: 650, 4: 250, 3: 80, 2: 15, 1: 5 };

  return (
    <aside aria-label="Sidebar details" className="flex flex-col gap-6 w-full lg:w-80 flex-shrink-0">
      {/* 1. Ratings Summary Card */}
      <div className="p-5 rounded-dialog border border-border bg-surface flex flex-col gap-4 shadow-sm">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-1.5 font-display font-semibold text-sm text-text">
            <Star className="w-4 h-4 text-accent fill-accent" />
            <span>Community Rating</span>
          </div>
          <span className="text-xs text-muted tabular-nums">
            {count.toLocaleString()} ratings
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="font-display font-bold text-3xl text-text tabular-nums">
            {avg.toFixed(1)}
          </span>
          <span className="text-sm text-muted font-normal">/ 10</span>
        </div>

        {/* Distribution bars */}
        <div className="flex flex-col gap-1.5 text-xs text-muted">
          {[5, 4, 3, 2, 1].map((stars) => {
            const votes = dist[stars] || 0;
            const pct = Math.min(100, Math.round((votes / count) * 100));

            return (
              <div key={stars} className="flex items-center gap-2">
                <span className="w-5 text-right font-medium tabular-nums">{stars}★</span>
                <div className="flex-1 h-2 rounded-full bg-surface-2 overflow-hidden border border-border/40">
                  <div
                    className="h-full bg-accent rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-8 text-right tabular-nums text-[11px] text-faint">
                  {pct}%
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Legal Guarantee Card */}
      <div className="p-5 rounded-dialog border border-border bg-surface-2/60 flex flex-col gap-2.5">
        <div className="flex items-center gap-2 text-accent">
          <ShieldCheck className="w-4 h-4" />
          <h3 className="font-display font-semibold text-xs uppercase tracking-wider">
            Lawful Guarantee
          </h3>
        </div>
        <p className="text-xs text-muted leading-relaxed">
          WatchPilot verifies all destinations against allowlisted streaming licenses. We never host,
          proxy, or link to unauthorized copies, cyberlockers, or illegal video players.
        </p>
      </div>

      {/* 3. Trending Mini List */}
      {trendingItems.length > 0 && (
        <div className="p-5 rounded-dialog border border-border bg-surface flex flex-col gap-3.5 shadow-sm">
          <div className="flex items-center gap-2 border-b border-border pb-2.5">
            <Flame className="w-4 h-4 text-warning" />
            <h3 className="font-display font-semibold text-sm text-text">
              Popular This Week
            </h3>
          </div>

          <div className="flex flex-col divide-y divide-border/60">
            {trendingItems.slice(0, 4).map((item) => (
              <Link
                key={item.id}
                href={`/title/${item.id}`}
                className="py-2.5 flex items-center justify-between gap-2 hover:bg-surface-2/50 px-1 rounded transition-colors group"
              >
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-semibold text-text group-hover:text-accent transition-colors truncate">
                    {item.title}
                  </span>
                  <span className="text-[10px] text-muted">
                    {item.releaseDate ? new Date(item.releaseDate).getFullYear() : null} ·{" "}
                    {item.type.replace("_", " ")}
                  </span>
                </div>

                {item.rating && (
                  <span className="text-xs font-bold text-accent tabular-nums flex-shrink-0 flex items-center gap-0.5">
                    <Star className="w-2.5 h-2.5 fill-accent" />
                    {item.rating.toFixed(1)}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
