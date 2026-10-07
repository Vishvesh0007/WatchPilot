"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Tv, Search, ExternalLink, ArrowRight, ShieldCheck } from "lucide-react";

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

  useEffect(() => {
    async function loadTitles() {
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
    }
    const timer = setTimeout(loadTitles, 200);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      <div className="flex flex-col gap-1 border-b border-border pb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
          <Tv className="w-6 h-6 text-accent" />
          <span>Where to Watch Management</span>
        </h1>
        <p className="text-xs text-muted">
          Select a catalog title below to inspect, verify, or add legal streaming and purchase
          destinations.
        </p>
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
    </div>
  );
}
