"use client";

import { useState, useEffect } from "react";
import {
  RefreshCw,
  Play,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Lock,
  AlertTriangle,
} from "lucide-react";

interface ImportJob {
  id: string;
  source: string;
  status: string;
  processedCount: number;
  overwrittenCount: number;
  skippedLockedCount: number;
  errors: string[];
  startedAt: string;
  completedAt?: string;
}

export default function AdminMetadataImportsPage() {
  const [jobs, setJobs] = useState<ImportJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [selectedSource, setSelectedSource] = useState<"TMDB" | "MAL" | "JUSTWATCH">("TMDB");
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadJobs = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/imports");
      if (res.ok) {
        const data = await res.json();
        setJobs(data.jobs || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  const handleTriggerSync = async () => {
    setTriggering(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/v1/admin/imports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: selectedSource }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback(data.message);
        loadJobs();
        setTimeout(() => setFeedback(null), 4000);
      }
    } finally {
      setTriggering(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
            <RefreshCw className="w-6 h-6 text-accent" />
            <span>Metadata Import & Sync Operations</span>
          </h1>
          <p className="text-xs text-muted mt-1">
            Execute external metadata synchronization jobs. Protected/locked title fields are strictly preserved.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <select
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value as any)}
            className="px-3 py-1.5 rounded-ctl bg-surface border border-border text-xs text-text focus:outline-none"
          >
            <option value="TMDB">TMDB Adapter</option>
            <option value="MAL">MyAnimeList Adapter</option>
            <option value="JUSTWATCH">JustWatch Availability</option>
          </select>
          <button
            onClick={handleTriggerSync}
            disabled={triggering}
            className="px-4 py-1.5 rounded-ctl bg-accent text-accent-contrast font-medium text-xs flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{triggering ? "Syncing..." : "Run Sync Now"}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Field Locking Policy Banner */}
      <div className="p-4 rounded-card border border-amber-500/20 bg-amber-500/5 flex items-start gap-3 text-xs">
        <Lock className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
        <div className="flex flex-col gap-0.5 text-muted">
          <span className="font-semibold text-text">Field Lock Invariant Enforced</span>
          <p>
            When staff members lock a synopsis, poster, or rating on an individual title, metadata import jobs
            are prohibited from overwriting those values. Locked fields are counted and logged per job run.
          </p>
        </div>
      </div>

      {/* Jobs Table */}
      <div className="rounded-card border border-border bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-2 text-faint font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Job ID</th>
                <th className="py-3 px-4">Source Adapter</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Processed</th>
                <th className="py-3 px-4">Locked Skipped</th>
                <th className="py-3 px-4">Started At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted">Loading import history...</td>
                </tr>
              ) : jobs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted">No metadata import jobs run yet.</td>
                </tr>
              ) : (
                jobs.map((j) => (
                  <tr key={j.id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="py-3 px-4 font-mono text-[11px] text-text font-medium">{j.id}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-surface-2 text-muted border border-border font-semibold">
                        {j.source}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        {j.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-text">{j.processedCount} titles</td>
                    <td className="py-3 px-4 font-mono text-amber-400">{j.skippedLockedCount} locked</td>
                    <td className="py-3 px-4 text-faint text-[11px]">
                      {new Date(j.startedAt).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
