"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Film,
  Search,
  ExternalLink,
  ShieldAlert,
  Edit,
  Tv,
  CheckCircle2,
  Lock,
  GitMerge,
  Eye,
  EyeOff,
  AlertCircle,
  X,
} from "lucide-react";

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
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mergeModalItem, setMergeModalItem] = useState<AdminMediaItem | null>(null);
  const [targetMergeId, setTargetMergeId] = useState("");
  const [mergeLoading, setMergeLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const fetchTitles = useCallback(async () => {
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
  }, [query]);

  useEffect(() => {
    const timer = setTimeout(fetchTitles, 200);
    return () => clearTimeout(timer);
  }, [fetchTitles]);

  const toggleHide = async (item: AdminMediaItem) => {
    try {
      const nextHidden = !item.hidden;
      const res = await fetch(`/api/v1/admin/media/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hidden: nextHidden }),
      });
      if (res.ok) {
        setTitles((prev) =>
          prev.map((t) => (t.id === item.id ? { ...t, hidden: nextHidden } : t))
        );
        setActionMessage(`Title '${item.title}' is now ${nextHidden ? "hidden" : "visible"}.`);
        setTimeout(() => setActionMessage(null), 3000);
      }
    } catch {
      setError("Failed to update title visibility");
    }
  };

  const handleBulkVisibility = async (hide: boolean) => {
    for (const id of selectedIds) {
      await fetch(`/api/v1/admin/media/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hidden: hide }),
      });
    }
    setTitles((prev) =>
      prev.map((t) => (selectedIds.includes(t.id) ? { ...t, hidden: hide } : t))
    );
    setSelectedIds([]);
    setActionMessage(`Updated visibility for ${selectedIds.length} titles.`);
    setTimeout(() => setActionMessage(null), 3000);
  };

  const handleMergeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mergeModalItem || !targetMergeId) return;

    setMergeLoading(true);
    try {
      const res = await fetch(`/api/v1/admin/media/${mergeModalItem.id}/merge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetMediaId: targetMergeId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Merge failed");

      setActionMessage(data.message || "Titles merged successfully.");
      setMergeModalItem(null);
      setTargetMergeId("");
      fetchTitles();
      setTimeout(() => setActionMessage(null), 4000);
    } catch (err: any) {
      setError(err.message || "Failed to merge titles");
    } finally {
      setMergeLoading(false);
    }
  };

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
            Manage metadata, merge duplicates, lock fields from automated imports, and configure legal availability.
          </p>
        </div>
      </div>

      {actionMessage && (
        <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{actionMessage}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)}><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Bulk action toolbar */}
      {selectedIds.length > 0 && (
        <div className="flex items-center justify-between p-3 rounded bg-surface-2 border border-border text-xs">
          <span className="font-medium text-text">{selectedIds.length} titles selected</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleBulkVisibility(true)}
              className="px-2.5 py-1 rounded bg-surface border border-border text-muted hover:text-text"
            >
              Bulk Hide
            </button>
            <button
              onClick={() => handleBulkVisibility(false)}
              className="px-2.5 py-1 rounded bg-surface border border-border text-emerald-400 hover:text-emerald-300"
            >
              Bulk Unhide
            </button>
            <button
              onClick={() => setSelectedIds([])}
              className="text-xs text-muted hover:underline ml-2"
            >
              Deselect
            </button>
          </div>
        </div>
      )}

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
                <th className="py-3 px-4 w-8">
                  <input
                    type="checkbox"
                    checked={titles.length > 0 && selectedIds.length === titles.length}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? titles.map((t) => t.id) : [])
                    }
                    className="rounded border-border"
                  />
                </th>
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
                  <td colSpan={8} className="py-12 text-center text-muted">
                    Loading titles catalog...
                  </td>
                </tr>
              ) : titles.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted">
                    No titles found matching &ldquo;{query}&rdquo;.
                  </td>
                </tr>
              ) : (
                titles.map((item) => {
                  const year = item.releaseDate
                    ? new Date(item.releaseDate).getFullYear()
                    : "—";
                  const isSelected = selectedIds.includes(item.id);

                  return (
                    <tr key={item.id} className="hover:bg-surface-2/50 transition-colors">
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedIds([...selectedIds, item.id]);
                            else setSelectedIds(selectedIds.filter((id) => id !== item.id));
                          }}
                          className="rounded border-border"
                        />
                      </td>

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
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 text-[10px] font-medium">
                            <Lock className="w-2.5 h-2.5" />
                            {item.lockedFields.length} locked
                          </span>
                        ) : (
                          <span className="text-faint text-[11px]">None</span>
                        )}
                      </td>

                      {/* Status & Quick Toggle */}
                      <td className="py-3 px-4">
                        <button
                          onClick={() => toggleHide(item)}
                          className="inline-flex items-center gap-1 cursor-pointer"
                          title="Click to toggle visibility"
                        >
                          {item.hidden ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-red-500/10 text-red-400 border border-red-500/20">
                              <EyeOff className="w-3 h-3" /> Hidden
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              <Eye className="w-3 h-3" /> Published
                            </span>
                          )}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setMergeModalItem(item);
                              const other = titles.find((t) => t.id !== item.id);
                              if (other) setTargetMergeId(other.id);
                            }}
                            className="p-1.5 rounded text-muted hover:text-accent hover:bg-surface-2 transition-colors"
                            title="Merge Duplicate into Another Title"
                          >
                            <GitMerge className="w-3.5 h-3.5" />
                          </button>
                          <Link
                            href={`/admin/titles/${item.id}`}
                            className="p-1.5 rounded text-muted hover:text-text hover:bg-surface-2 transition-colors"
                            title="Edit Title"
                          >
                            <Edit className="w-3.5 h-3.5" />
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

      {/* Merge Duplicate Modal */}
      {mergeModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-surface border border-border rounded-card p-6 max-w-md w-full shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-semibold text-sm text-text flex items-center gap-2">
                <GitMerge className="w-4 h-4 text-accent" />
                <span>Merge Duplicate Title</span>
              </h2>
              <button
                onClick={() => setMergeModalItem(null)}
                className="text-muted hover:text-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-muted leading-relaxed">
              Merging will transfer availability links and reviews from{" "}
              <strong className="text-text">{mergeModalItem.title}</strong> into the canonical title, then hide this duplicate record.
            </p>

            <form onSubmit={handleMergeSubmit} className="flex flex-col gap-3">
              <div>
                <label className="text-[11px] font-semibold text-text uppercase tracking-wider block mb-1">
                  Canonical Target Title
                </label>
                <select
                  value={targetMergeId}
                  onChange={(e) => setTargetMergeId(e.target.value)}
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                  required
                >
                  <option value="">Select canonical target...</option>
                  {titles
                    .filter((t) => t.id !== mergeModalItem.id)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.type})
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-border mt-2">
                <button
                  type="button"
                  onClick={() => setMergeModalItem(null)}
                  className="px-3 py-1.5 rounded-ctl bg-surface-2 text-muted text-xs hover:text-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={mergeLoading || !targetMergeId}
                  className="px-4 py-1.5 rounded-ctl bg-accent text-accent-contrast font-medium text-xs hover:opacity-90 disabled:opacity-50"
                >
                  {mergeLoading ? "Merging..." : "Confirm & Merge"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
