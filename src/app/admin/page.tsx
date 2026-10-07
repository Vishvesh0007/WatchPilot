import { Shield, Film, AlertTriangle, Users, Database } from "lucide-react";

export default function AdminDashboardPage() {
  const stats = [
    { label: "Catalog Titles", value: "0", icon: Film, note: "Sprint 1 Catalog Pending" },
    { label: "Open Reports", value: "0", icon: AlertTriangle, note: "Zero infractions" },
    { label: "Active Users", value: "1", icon: Users, note: "Local Administrator" },
    { label: "Legal Providers", value: "7", icon: Database, note: "Configured allowlist" },
  ];

  return (
    <div className="flex flex-col gap-8 max-w-5xl">
      <div className="flex flex-col gap-1 border-b border-border pb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
          <Shield className="w-6 h-6 text-accent" />
          <span>Admin Dashboard</span>
        </h1>
        <p className="text-xs text-muted">
          WatchPilot Content Management & Compliance Panel (Sprint 0 Foundation).
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="p-5 rounded-card border border-border bg-surface flex flex-col gap-2"
            >
              <div className="flex items-center justify-between text-muted">
                <span className="text-xs font-medium">{stat.label}</span>
                <Icon className="w-4 h-4 text-accent" />
              </div>
              <span className="font-display text-2xl font-bold text-text tabular-nums">
                {stat.value}
              </span>
              <span className="text-[11px] text-faint">{stat.note}</span>
            </div>
          );
        })}
      </div>

      {/* Legal & Policy Compliance Reminder */}
      <div className="p-4 rounded-card border border-accent/20 bg-accent/5 flex flex-col gap-1.5 text-xs">
        <div className="flex items-center gap-2 font-semibold text-accent">
          <AlertTriangle className="w-4 h-4" />
          <span>Non-Negotiable Compliance Guardrail</span>
        </div>
        <p className="text-muted leading-relaxed">
          WatchPilot strictly forbids unauthorized file distribution, torrents, magnet links, or proxying of video streams. All availability links must point directly to verified, allowlisted provider destinations with region tags and freshness timestamps.
        </p>
      </div>
    </div>
  );
}
