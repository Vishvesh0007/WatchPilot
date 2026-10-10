"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Tv,
  Search,
  ExternalLink,
  ArrowRight,
  ShieldCheck,
  Upload,
  CheckCircle2,
  AlertTriangle,
  X,
  FileSpreadsheet,
} from "lucide-react";

interface AdminMediaSummary {
  id: string;
  title: string;
  type: string;
  availabilityCount: number;
  releaseDate?: string | null;
}

export default function AdminAvailabilityHubPage() {
  const [titles, setTitles] = useState<AdminMediaSummary[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  // CSV Import Modal state
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState<{
    success: boolean;
    totalRows?: number;
    importedCount?: number;
    failedRows?: { row: number; error: string; raw: string }[];
  } | null>(null);

  const loadTitles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/admin/media?q=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data = await res.json();
        setTitles(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const timer = setTimeout(loadTitles, 200);
    return () => clearTimeout(timer);
  }, [loadTitles]);

  const handleCsvSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) return;

    setImporting(true);
    setImportReport(null);

    try {
      const res = await fetch("/api/v1/admin/availability/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText: csvText.trim() }),
      });
      const data = await res.json();
      setImportReport(data);
      if (data.success && data.importedCount > 0) {
        loadTitles();
      }
    } catch {
      setImportReport({
        success: false,
        failedRows: [{ row: 0, error: "Network error during CSV upload.", raw: "" }],
      });
    } finally {
      setImporting(false);
    }
  };

  const sampleCsv = `mediaId,provider,type,region,url,quality,audio
movie-spirited-away-2001,Netflix,SUBSCRIPTION,IN,https://www.netflix.com/title/60023642,4K,ja
anime-frieren-2023,Crunchyroll,SUBSCRIPTION,US,https://www.crunchyroll.com/series/GEXH3WKK0/frieren,1080p,ja`;

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
            <Tv className="w-6 h-6 text-accent" />
            <span>Where to Watch Management</span>
          </h1>
          <p className="text-xs text-muted mt-1">
            Manage legal streaming links, run row-by-row allowlist verification, or bulk import via CSV.
          </p>
        </div>
        <button
          onClick={() => {
            setCsvModalOpen(true);
            setImportReport(null);
          }}
          className="px-3.5 py-2 rounded-ctl bg-accent text-accent-contrast font-medium text-xs flex items-center gap-2 hover:opacity-90 transition-opacity self-start sm:self-auto"
        >
          <Upload className="w-4 h-4" />
          <span>Bulk CSV Import</span>
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-faint" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter catalog titles by name to edit availability..."
          className="w-full pl-10 pr-4 py-2.5 rounded-ctl bg-surface border border-border text-xs text-text placeholder:text-faint focus:outline-none focus:border-accent"
        />
      </div>

      <div className="rounded-card border border-border bg-surface overflow-hidden">
        <div className="divide-y divide-border">
          {loading ? (
            <div className="p-8 text-center text-xs text-muted">Loading titles...</div>
          ) : titles.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted">No titles found.</div>
          ) : (
            titles.map((t) => (
              <div
                key={t.id}
                className="p-4 flex items-center justify-between hover:bg-surface-2/40 transition-colors"
              >
                <div className="flex flex-col gap-0.5">
                  <div className="font-semibold text-text text-xs flex items-center gap-2">
                    <span>{t.title}</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-surface-2 text-faint border border-border">
                      {t.type.replace("_", " ")}
                    </span>
                  </div>
                  <div className="text-[11px] text-muted flex items-center gap-2">
                    <span>{t.availabilityCount} legal links active</span>
                    <span>•</span>
                    <span>ID: {t.id}</span>
                  </div>
                </div>

                <Link
                  href={`/admin/titles/${t.id}/availability`}
                  className="px-3 py-1.5 rounded-ctl bg-accent/10 hover:bg-accent/20 text-accent font-medium text-xs flex items-center gap-1.5 transition-colors"
                >
                  <span>Manage Links</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Bulk CSV Import Modal */}
      {csvModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-surface border border-border rounded-card p-6 max-w-xl w-full shadow-2xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-semibold text-sm text-text flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-accent" />
                <span>Bulk CSV Availability Import</span>
              </h2>
              <button onClick={() => setCsvModalOpen(false)} className="text-muted hover:text-text">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-muted leading-relaxed">
              Upload or paste streaming availability records. Each row is strictly validated against
              the approved ProviderDomain allowlist. Non-allowlisted or unauthorized domains are automatically rejected.
            </p>

            <form onSubmit={handleCsvSubmit} className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-text uppercase tracking-wider">
                  CSV Data (mediaId, provider, type, region, url...)
                </label>
                <button
                  type="button"
                  onClick={() => setCsvText(sampleCsv)}
                  className="text-[11px] text-accent hover:underline"
                >
                  Load Sample Template
                </button>
              </div>

              <textarea
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                placeholder="mediaId,provider,type,region,url..."
                rows={8}
                className="w-full p-3 font-mono text-[11px] rounded-ctl bg-surface-2 border border-border text-text focus:outline-none focus:border-accent"
                required
              />

              {importReport && (
                <div className="flex flex-col gap-2 p-3 rounded bg-surface-2 border border-border text-xs">
                  <div className="flex items-center gap-2 font-semibold">
                    {importReport.importedCount && importReport.importedCount > 0 ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                    )}
                    <span>
                      Imported {importReport.importedCount ?? 0} of {importReport.totalRows ?? 0} rows.
                    </span>
                  </div>

                  {importReport.failedRows && importReport.failedRows.length > 0 && (
                    <div className="flex flex-col gap-1 mt-1 text-[11px]">
                      <span className="font-medium text-red-400">
                        {importReport.failedRows.length} validation rejections:
                      </span>
                      <ul className="list-disc pl-4 space-y-0.5 text-muted">
                        {importReport.failedRows.slice(0, 5).map((err, i) => (
                          <li key={i}>
                            Row {err.row}: {err.error}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-border mt-2">
                <button
                  type="button"
                  onClick={() => setCsvModalOpen(false)}
                  className="px-3 py-1.5 rounded-ctl bg-surface-2 text-muted text-xs hover:text-text"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={importing || !csvText.trim()}
                  className="px-4 py-1.5 rounded-ctl bg-accent text-accent-contrast font-medium text-xs hover:opacity-90 disabled:opacity-50"
                >
                  {importing ? "Validating & Importing..." : "Validate & Import"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
