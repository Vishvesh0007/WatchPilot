"use client";

import { useState } from "react";
import {
  ShieldCheck,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Globe,
  Bookmark,
} from "lucide-react";
import { GroupedAvailability, AvailabilityItem } from "@/adapters/availability/interface";
import { formatCheckedTime } from "@/adapters/availability/grouping";
import { cn } from "@/lib/utils";

interface AvailabilityTableProps {
  grouped: GroupedAvailability;
  currentRegion: string;
  onRegionChange: (region: string) => void;
  attribution?: { text: string; url: string };
  mediaTitle?: string;
}

const REGION_NAMES: Record<string, string> = {
  IN: "India",
  US: "United States",
  GB: "United Kingdom",
  JP: "Japan",
  CA: "Canada",
  AU: "Australia",
  ALL: "Worldwide",
};

export function AvailabilityTable({
  grouped,
  currentRegion,
  onRegionChange,
  attribution = {
    text: "Availability powered by JustWatch via TMDB",
    url: "https://www.themoviedb.org",
  },
  mediaTitle = "this title",
}: AvailabilityTableProps) {
  const [showOutdated, setShowOutdated] = useState(false);
  const regionName = REGION_NAMES[currentRegion.toUpperCase()] || currentRegion;

  const hasActiveRows =
    grouped.subscription.length > 0 ||
    grouped.freeAds.length > 0 ||
    grouped.rent.length > 0 ||
    grouped.buy.length > 0;

  const renderGroup = (
    title: string,
    badgeColor: string,
    items: AvailabilityItem[]
  ) => {
    if (items.length === 0) return null;

    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 px-1">
          <span
            className={cn(
              "px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider",
              badgeColor
            )}
          >
            {title}
          </span>
          <span className="text-xs text-muted tabular-nums">({items.length})</span>
        </div>

        <div className="overflow-x-auto rounded-card border border-border bg-surface">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border/80 bg-surface-2/60 text-muted font-medium text-[11px]">
                <th className="py-2.5 px-4 font-medium">Provider</th>
                <th className="py-2.5 px-4 font-medium hidden sm:table-cell">Quality & Audio</th>
                <th className="py-2.5 px-4 font-medium">Freshness</th>
                <th className="py-2.5 px-4 font-medium text-right">Watch Option</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {items.map((row, idx) => {
                const relativeTime = formatCheckedTime(row.lastCheckedAt);
                const hasPrice = row.price !== undefined && row.price !== null;

                return (
                  <tr
                    key={idx}
                    className="hover:bg-surface-2/50 transition-colors"
                  >
                    {/* Provider name */}
                    <td className="py-3 px-4 font-semibold text-text">
                      <div className="flex items-center gap-2">
                        <span>{row.provider}</span>
                        {hasPrice && (
                          <span className="text-muted font-normal tabular-nums text-[11px]">
                            ({row.currency || "$"}{row.price})
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Quality & Audio */}
                    <td className="py-3 px-4 text-muted hidden sm:table-cell">
                      <div className="flex items-center gap-2">
                        {row.quality && (
                          <span className="px-1.5 py-0.5 rounded bg-surface-2 border border-border text-[10px] uppercase font-bold text-text">
                            {row.quality}
                          </span>
                        )}
                        <span>{row.audio || "Original"}</span>
                      </div>
                    </td>

                    {/* Freshness */}
                    <td className="py-3 px-4 text-muted tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[11px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>{relativeTime}</span>
                      </span>
                    </td>

                    {/* Action Link */}
                    <td className="py-3 px-4 text-right">
                      <a
                        href={row.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-ctl bg-accent text-accent-ink font-semibold text-xs hover:opacity-95 transition-opacity"
                        title={`Watch on official ${row.provider} page`}
                      >
                        <span>Watch</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <section
      id="where-to-watch"
      aria-label="Where to Watch Legally"
      className="w-full rounded-dialog border border-border bg-surface p-5 sm:p-7 flex flex-col gap-6 shadow-sm"
    >
      {/* Table Header: Title + Region Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-ctl bg-accent/15 text-accent border border-accent/25">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-lg sm:text-xl text-text">
              Where to Watch (Legal Availability)
            </h2>
            <p className="text-xs text-muted">
              Verified links to licensed digital platforms. Zero unauthorized streams.
            </p>
          </div>
        </div>

        {/* Region Selector */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Globe className="w-4 h-4 text-muted" />
          <label htmlFor="availability-region-select" className="text-xs text-muted font-medium">
            Region:
          </label>
          <select
            id="availability-region-select"
            aria-label="Select streaming region"
            value={currentRegion.toUpperCase()}
            onChange={(e) => onRegionChange(e.target.value)}
            className="h-8 px-2.5 rounded-ctl bg-surface-2 border border-border text-xs font-semibold text-text focus:outline-none focus:border-accent transition-colors"
          >
            <option value="IN">India (IN)</option>
            <option value="US">United States (US)</option>
            <option value="GB">United Kingdom (GB)</option>
            <option value="JP">Japan (JP)</option>
            <option value="CA">Canada (CA)</option>
            <option value="AU">Australia (AU)</option>
            <option value="ALL">All Regions</option>
          </select>
        </div>
      </div>

      {/* Grouped Availability Rows */}
      {hasActiveRows ? (
        <div className="flex flex-col gap-6">
          {/* 1. Subscription */}
          {renderGroup(
            "Subscription",
            "bg-av-subscription/15 text-av-subscription border border-av-subscription/25",
            grouped.subscription
          )}

          {/* 2. Free / Ads */}
          {renderGroup(
            "Free / With Ads",
            "bg-emerald-500/15 text-emerald-400 border border-emerald-500/25",
            grouped.freeAds
          )}

          {/* 3. Rent */}
          {renderGroup(
            "Rent",
            "bg-av-rent/15 text-av-rent border border-av-rent/25",
            grouped.rent
          )}

          {/* 4. Buy */}
          {renderGroup(
            "Buy Digital",
            "bg-purple-500/15 text-purple-400 border border-purple-500/25",
            grouped.buy
          )}

          {/* 5. Stale / Outdated folded section */}
          {grouped.outdated.length > 0 && (
            <div className="pt-2 border-t border-border/60">
              <button
                type="button"
                onClick={() => setShowOutdated(!showOutdated)}
                className="inline-flex items-center gap-2 text-xs font-medium text-muted hover:text-text transition-colors"
              >
                <AlertCircle className="w-3.5 h-3.5 text-warning" />
                <span>
                  May be outdated ({grouped.outdated.length} option{grouped.outdated.length === 1 ? "" : "s"})
                </span>
                {showOutdated ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {showOutdated && (
                <div className="mt-3 p-3 rounded-card bg-surface-2 border border-border/80 flex flex-col gap-2">
                  <p className="text-[11px] text-muted">
                    Availability was checked more than 48 hours ago. Please confirm availability on
                    the provider&apos;s site before purchase.
                  </p>
                  <div className="divide-y divide-border/60">
                    {grouped.outdated.map((item, idx) => (
                      <div
                        key={idx}
                        className="py-2 flex items-center justify-between text-xs"
                      >
                        <span className="font-medium text-text">
                          {item.provider} ({item.type})
                        </span>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-accent hover:underline inline-flex items-center gap-1 font-semibold text-[11px]"
                        >
                          <span>Confirm link</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Empty State */
        <div className="py-12 px-4 rounded-card border border-dashed border-border bg-surface-2/40 flex flex-col items-center justify-center text-center gap-3">
          <AlertCircle className="w-7 h-7 text-muted" />
          <div className="max-w-md flex flex-col gap-1">
            <h3 className="font-display font-semibold text-base text-text">
              Not available to stream in {regionName} right now
            </h3>
            <p className="text-xs text-muted leading-relaxed">
              Save {mediaTitle} to your watchlist, and we&apos;ll notify you when regional licenses
              update or streaming providers add this title.
            </p>
          </div>
          <button
            type="button"
            className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-ctl bg-accent text-accent-ink text-xs font-semibold hover:opacity-95 transition-opacity"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Save to Watchlist</span>
          </button>
        </div>
      )}

      {/* Attribution Note */}
      <div className="pt-2 border-t border-border/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-muted">
        <span>
          <a
            href={attribution.url}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline text-muted hover:text-text font-medium"
          >
            {attribution.text}
          </a>
        </span>
        <span className="text-faint">
          All watch links direct to verified, licensed HTTPS provider destinations.
        </span>
      </div>
    </section>
  );
}
