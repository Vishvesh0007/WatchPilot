"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Film, Search, ExternalLink, ShieldAlert, Edit, Tv, CheckCircle2, Lock } from "lucide-react";

interface AdminMediaItem {
  id: string;
  title: string;
  originalTitle?: string | null;
  type: string;
  releaseDate?: string | null;
  rating?: number | null;
  posterUrl?: string | null;
  hidden: boolean;
  lockedFields: string[];
  genres: string[];
  availabilityCount: number;
  updatedAt: string;
}

export default function AdminTitlesPage() {
  const [titles, setTitles] = useState<AdminMediaItem[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchTitles() {
      setLoading(true);
      try {
        const res = await fetch(`/api/v1/admin/media?q=${encodeURIComponent(query)}`);
        if (!res.ok) throw new Error("Failed to load catalog titles");
        const data = await res.json();
        setTitles(data.items || []);
      } catch (err: any) {
        setError(err.message || "Could not load titles");
      } finally {
        setLoading(false);
      }
    }

    const timer = setTimeout(fetchTitles, 200);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="flex flex-col gap-6 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
            <Film className="w-6 h-6 text-accent" />
            <span>Title Catalog Management</span>
          </h1>
          <p className="text-xs text-muted mt-1">
            Manage metadata, lock fields from automated scrapers, and configure legal availability.
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-faint" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search catalog titles by English or original name..."
          className="w-full pl-10 pr-4 py-2.5 rounded-ctl bg-surface border border-border text-xs text-text placeholder:text-faint focus:outline-none focus:border-accent"
        />
      </div>

      {/* Titles Table */}
      <div className="rounded-card border border-border bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-2 text-faint font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Title & Poster</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Rating</th>
                <th className="py-3 px-4">Where to Watch</th>
                <th className="py-3 px-4">Locked Fields</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted">
                    Loading titles catalog...
                  </td>
                </tr>
              ) : titles.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted">
                    No titles found matching &ldquo;{query}&rdquo;.
                  </td>
                </tr>
              ) : (
                titles.map((item) => {
                  const year = item.releaseDate
                    ? new Date(item.releaseDate).getFullYear()
                    : "—";

                  return (
                    <tr key={item.id} className="hover:bg-surface-2/50 transition-colors">
                      {/* Title & Poster */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="relative w-9 h-13 rounded bg-surface-2 overflow-hidden flex-shrink-0 border border-border/50">
                            {item.posterUrl ? (
                              <Image
                                src={item.posterUrl}
                                alt={item.title}
                                fill
                                sizes="36px"
                                className="object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-faint text-[10px]">
                                No img
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-text">{item.title}</div>
                            {item.originalTitle && item.originalTitle !== item.title && (
                              <div className="text-[11px] text-faint">{item.originalTitle}</div>
                            )}
                            <div className="text-[10px] text-muted">{year}</div>
                          </div>
                        </div>
                      </td>

                      {/* Type */}
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-2 text-muted border border-border">
                          {item.type.replace("_", " ")}
                        </span>
                      </td>

                      {/* Rating */}
                      <td className="py-3 px-4 font-mono font-medium text-text">
                        {item.rating ? item.rating.toFixed(1) : "—"}
                      </td>

                      {/* Where to Watch count */}
                      <td className="py-3 px-4">
                        <Link
                          href={`/admin/titles/${item.id}/availability`}
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-accent/10 text-accent hover:bg-accent/20 transition-colors font-medium text-[11px]"
                        >
                          <Tv className="w-3 h-3" />
                          <span>{item.availabilityCount} legal links</span>
                        </Link>
                      </td>

                      {/* Locked fields */}
                      <td className="py-3 px-4">
                        {item.lockedFields && item.lockedFields.length > 0 ? (
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-warning/10 text-warning text-[10px] font-medium">
                              <Lock className="w-2.5 h-2.5" />
                              {item.lockedFields.length} locked
                            </span>
                          </div>
                        ) : (
                          <span className="text-faint text-[11px]">None</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        {item.hidden ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-destructive/10 text-destructive border border-destructive/20">
                            Hidden
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-success/10 text-success border border-success/20">
                            Published
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/admin/titles/${item.id}`}
                            className="p-1.5 rounded text-muted hover:text-text hover:bg-surface-2 transition-colors"
                            title="Edit Title"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </Link>
                          <Link
                            href={`/admin/titles/${item.id}/availability`}
                            className="p-1.5 rounded text-muted hover:text-text hover:bg-surface-2 transition-colors"
                            title="Manage Availability"
                          >
                            <Tv className="w-3.5 h-3.5" />
                          </Link>
                          <Link
                            href={`/title/${item.id}`}
                            target="_blank"
                            className="p-1.5 rounded text-muted hover:text-text hover:bg-surface-2 transition-colors"
                            title="View on site"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
