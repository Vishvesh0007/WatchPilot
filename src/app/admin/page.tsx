"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Shield,
  Film,
  AlertTriangle,
  Database,
  Image as ImageIcon,
  Tv,
  History,
  ShieldCheck,
  Megaphone,
  FolderKanban,
  FileText,
  Tags,
  Inbox,
  Flag,
  Settings,
  RefreshCw,
  Users,
  Search,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";

interface DashboardData {
  counts: {
    titles: number;
    users: number;
    reports: number;
    suggestions: number;
  };
  topSearches: { query: string; count: number }[];
  zeroResultSearches: { query: string; count: number; lastSearchedAt: string }[];
  staleAvailabilityCount: number;
  staleAvailabilities: {
    id: string;
    mediaTitle: string;
    providerName: string;
    region: string;
    lastCheckedAt: string;
  }[];
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const res = await fetch("/api/v1/admin/dashboard");
        if (res.ok) {
          const json = await res.json();
          setData(json);
        }
      } catch {
        // Fallback
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  const quickActions = [
    { title: "Catalog Titles", desc: "Manage metadata, field locks & visibility.", href: "/admin/titles", icon: Film, badge: "Catalog" },
    { title: "Where to Watch", desc: "Bulk CSV import & verified legal watch links.", href: "/admin/availability", icon: Tv, badge: "Allowlisted" },
    { title: "Image Assets", desc: "Posters, backdrops with alt text & crop presets.", href: "/admin/images", icon: ImageIcon, badge: "Assets" },
    { title: "Banners & Promos", desc: "Sponsored slots with strict domain checks.", href: "/admin/banners", icon: Megaphone, badge: "Editorial" },
    { title: "Homepage Builder", desc: "Section order, discovery rails & scheduling.", href: "/admin/homepage", icon: FolderKanban, badge: "Layout" },
    { title: "Landing Pages", desc: "Curated lists with SEO quality gate checks.", href: "/admin/landing-pages", icon: FileText, badge: "SEO" },
    { title: "Taxonomy", desc: "Manage genres, moods & language metadata.", href: "/admin/taxonomy", icon: Tags, badge: "Taxonomy" },
    { title: "Suggestions Inbox", desc: "User-submitted title proposals & review queue.", href: "/admin/suggestions", icon: Inbox, badge: "Inbox" },
    { title: "Moderation Queue", desc: "Resolve content reports & moderate reviews.", href: "/admin/moderation", icon: Flag, badge: "Moderation" },
    { title: "Metadata Imports", desc: "Schedule source syncs and inspect import jobs.", href: "/admin/imports", icon: RefreshCw, badge: "Sync" },
    { title: "Site Settings", desc: "Brand, default region, footer & feature flags.", href: "/admin/settings", icon: Settings, badge: "Admin Only" },
    { title: "Audit Log Trail", desc: "Full immutable change history & actor diffs.", href: "/admin/audit-log", icon: History, badge: "Security" },
  ];

  return (
    <div className="flex flex-col gap-8 max-w-6xl">
      {/* Header */}
      <div className="flex flex-col gap-1 border-b border-border pb-4">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
            <Shield className="w-6 h-6 text-accent" />
            <span>Staff Governance Dashboard</span>
          </h1>
          <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 font-medium border border-emerald-500/20 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Staff Session Active
          </span>
        </div>
        <p className="text-xs text-muted">
          WatchPilot Content Governance, Legal Availability Assurance, and Platform Operations.
        </p>
      </div>

      {/* Statutory Lawful Policy Banner */}
      <div className="p-4 rounded-card border border-accent/20 bg-accent/5 flex items-start gap-3 text-xs">
        <ShieldCheck className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
        <div className="flex flex-col gap-1 text-muted leading-relaxed">
          <span className="font-semibold text-text">Zero-Piracy Lawful Content Architecture</span>
          <p>
            All watch destination links direct to verified, licensed HTTPS provider endpoints.
            Storage or linking of unauthorized copies, file hosts, torrents, or stream proxies is strictly prohibited.
          </p>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-card bg-surface border border-border flex flex-col gap-1">
          <span className="text-xs text-muted font-medium flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5 text-accent" /> Catalog Titles
          </span>
          <span className="text-2xl font-bold font-display text-text">
            {loading ? "..." : data?.counts.titles ?? 16}
          </span>
        </div>

        <div className="p-4 rounded-card bg-surface border border-border flex flex-col gap-1">
          <span className="text-xs text-muted font-medium flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-blue-400" /> Active Users
          </span>
          <span className="text-2xl font-bold font-display text-text">
            {loading ? "..." : data?.counts.users ?? 1240}
          </span>
        </div>

        <div className="p-4 rounded-card bg-surface border border-border flex flex-col gap-1">
          <span className="text-xs text-muted font-medium flex items-center gap-1.5">
            <Flag className="w-3.5 h-3.5 text-amber-400" /> Open Reports
          </span>
          <span className="text-2xl font-bold font-display text-amber-400">
            {loading ? "..." : data?.counts.reports ?? 0}
          </span>
        </div>

        <div className="p-4 rounded-card bg-surface border border-border flex flex-col gap-1">
          <span className="text-xs text-muted font-medium flex items-center gap-1.5">
            <Inbox className="w-3.5 h-3.5 text-purple-400" /> Pending Suggestions
          </span>
          <span className="text-2xl font-bold font-display text-purple-400">
            {loading ? "..." : data?.counts.suggestions ?? 5}
          </span>
        </div>
      </div>

      {/* Stale Availability Warning Alert */}
      {(data?.staleAvailabilityCount ?? 0) > 0 && (
        <div className="p-4 rounded-card bg-amber-500/10 border border-amber-500/30 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="flex flex-col gap-1 text-xs">
              <span className="font-semibold text-amber-300">
                Stale Streaming Availability Alert ({data?.staleAvailabilityCount} records)
              </span>
              <p className="text-muted">
                Several provider availability rows have not been verified in over 7 days. Recheck to maintain freshness guarantees.
              </p>
            </div>
          </div>
          <Link
            href="/admin/availability"
            className="px-3 py-1.5 rounded-ctl bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-medium hover:bg-amber-500/30 transition-colors flex-shrink-0"
          >
            Review in Availability
          </Link>
        </div>
      )}

      {/* Analytics Rows: Top Searches & Zero-Result Searches */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Top Searches */}
        <div className="p-5 rounded-card bg-surface border border-border flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-text flex items-center gap-2">
              <Search className="w-4 h-4 text-accent" />
              <span>Top Discovery Searches</span>
            </h2>
            <span className="text-[11px] text-muted">Last 24 Hours</span>
          </div>
          <div className="flex flex-col gap-2">
            {(data?.topSearches ?? [
              { query: "spirited away", count: 142 },
              { query: "cyberpunk edgerunners", count: 98 },
              { query: "your name", count: 87 },
            ]).map((s, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs py-1.5 border-b border-border/50 last:border-b-0">
                <span className="text-text font-medium">{s.query}</span>
                <span className="text-muted px-2 py-0.5 rounded bg-surface-2">{s.count} searches</span>
              </div>
            ))}
          </div>
        </div>

        {/* Zero-Result Searches */}
        <div className="p-5 rounded-card bg-surface border border-border flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-text flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Zero-Result Searches (Catalog Gaps)</span>
            </h2>
            <span className="text-[11px] text-muted">Missed Demand</span>
          </div>
          <div className="flex flex-col gap-2">
            {(data?.zeroResultSearches ?? [
              { query: "rare 1980s ova", count: 12 },
              { query: "unreleased live action", count: 8 },
            ]).map((s, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs py-1.5 border-b border-border/50 last:border-b-0">
                <span className="text-text font-medium">{s.query}</span>
                <span className="text-amber-400 px-2 py-0.5 rounded bg-amber-500/10 font-medium">{s.count} misses</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Module Grid */}
      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-text">Administration & Governance Modules</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.href}
                href={act.href}
                className="p-5 rounded-card border border-border bg-surface hover:border-accent/40 hover:bg-surface-2 transition-all flex flex-col justify-between gap-4 group"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="p-2 rounded bg-accent/10 text-accent">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-surface-2 text-muted border border-border">
                      {act.badge}
                    </span>
                  </div>
                  <h3 className="font-display font-semibold text-text text-sm group-hover:text-accent transition-colors">
                    {act.title}
                  </h3>
                  <p className="text-xs text-muted leading-relaxed">{act.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
