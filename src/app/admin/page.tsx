import Link from "next/link";
import {
  Shield,
  Film,
  AlertTriangle,
  Database,
  Image as ImageIcon,
  Tv,
  History,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

export default function AdminDashboardPage() {
  const quickActions = [
    {
      title: "Catalog Titles",
      desc: "Manage title metadata, locked fields, and visibility.",
      href: "/admin/titles",
      icon: Film,
      badge: "Sprint 2 Active",
    },
    {
      title: "Where to Watch",
      desc: "Add legal watch links with strict server-side allowlist checks.",
      href: "/admin/availability",
      icon: Tv,
      badge: "Allowlist Enforced",
    },
    {
      title: "Image Assets",
      desc: "Register posters & backdrops with mandatory alt text & crop preview.",
      href: "/admin/images",
      icon: ImageIcon,
      badge: "Alt Text Required",
    },
    {
      title: "Providers & Domains",
      desc: "Manage approved streaming services and ProviderDomain allowlist.",
      href: "/admin/providers",
      icon: Database,
      badge: "Admin Only",
    },
    {
      title: "Audit Log Trail",
      desc: "Review immutable staff mutation records and security events.",
      href: "/admin/audit-log",
      icon: History,
      badge: "Audited",
    },
  ];

  return (
    <div className="flex flex-col gap-8 max-w-5xl">
      <div className="flex flex-col gap-1 border-b border-border pb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
          <Shield className="w-6 h-6 text-accent" />
          <span>Admin-Lite Dashboard</span>
        </h1>
        <p className="text-xs text-muted">
          WatchPilot Content Management, Availability Verification, and Compliance Panel.
        </p>
      </div>

      {/* Legal & Policy Compliance Banner */}
      <div className="p-4 rounded-card border border-accent/20 bg-accent/5 flex items-start gap-3 text-xs">
        <ShieldCheck className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
        <div className="flex flex-col gap-1 text-muted leading-relaxed">
          <span className="font-semibold text-text">Zero-Piracy Lawful Distribution Guarantee</span>
          <p>
            WatchPilot strictly forbids unauthorized file distribution, illicit file transfers, or
            proxying of video streams. All availability links must point directly to verified,
            allowlisted provider destinations with region tags and freshness timestamps.
          </p>
        </div>
      </div>

      {/* Quick Navigation Cards */}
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
                <h2 className="font-display font-semibold text-text text-sm group-hover:text-accent transition-colors">
                  {act.title}
                </h2>
                <p className="text-xs text-muted leading-relaxed">{act.desc}</p>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-medium text-accent">
                <span>Manage</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
