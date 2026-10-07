"use client";

import { useState, useEffect } from "react";
import {
  ShieldCheck,
  Plus,
  Globe,
  Database,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";

interface ProviderDomainItem {
  id: string;
  domain: string;
  active: boolean;
}

interface ProviderRecord {
  id: string;
  name: string;
  website?: string | null;
  domains: ProviderDomainItem[];
  _count?: { availability: number };
}

export default function AdminProvidersPage() {
  const [providers, setProviders] = useState<ProviderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form states
  const [providerName, setProviderName] = useState("");
  const [domain, setDomain] = useState("");
  const [website, setWebsite] = useState("");

  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  useEffect(() => {
    async function fetchProviders() {
      try {
        const res = await fetch("/api/v1/admin/providers");
        if (res.ok) {
          const data = await res.json();
          setProviders(data.providers || []);
        }
      } finally {
        setLoading(false);
      }
    }
    fetchProviders();
  }, []);

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorBanner(null);
    setSuccessBanner(null);

    try {
      const res = await fetch("/api/v1/admin/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerName: providerName.trim(),
          domain: domain.trim(),
          website: website.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to add provider domain");
      }

      setSuccessBanner(
        `Domain '${domain.trim()}' has been registered to ${providerName.trim()} and allowlisted.`
      );
      setProviderName("");
      setDomain("");
      setWebsite("");

      // Refresh list
      const refRes = await fetch("/api/v1/admin/providers");
      if (refRes.ok) {
        const refData = await refRes.json();
        setProviders(refData.providers || []);
      }
    } catch (err: any) {
      setErrorBanner(err.message || "Could not save provider domain");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col gap-1 border-b border-border pb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
          <Database className="w-6 h-6 text-accent" />
          <span>Legal Providers & Domain Allowlist</span>
        </h1>
        <p className="text-xs text-muted">
          Manage authorized distribution services and legal root domains (ADMIN only).
        </p>
      </div>

      {/* Security Rule Card */}
      <div className="p-4 rounded-card border border-accent/20 bg-accent/5 flex items-start gap-3 text-xs">
        <ShieldAlert className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
        <div className="flex flex-col gap-1 text-muted leading-relaxed">
          <span className="font-semibold text-text">Zero-Piracy Domain Allowlist Policy</span>
          <span>
            WatchPilot permits links exclusively to verified, licensed streaming or storefront
            domains. Unofficial file hosting services, unauthorized P2P networks, stream aggregators, URL
            shorteners, and non-HTTPS protocols are systematically rejected by server validation.
          </span>
        </div>
      </div>

      {/* Notifications */}
      {errorBanner && (
        <div className="p-3 rounded-card bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}
      {successBanner && (
        <div className="p-3 rounded-card bg-success/10 border border-success/30 text-success text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{successBanner}</span>
        </div>
      )}

      {/* Add New Provider Domain Form */}
      <div className="p-5 rounded-card border border-border bg-surface flex flex-col gap-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-faint flex items-center gap-2">
          <Plus className="w-4 h-4 text-accent" />
          <span>Register Approved Provider Domain</span>
        </h2>

        <form onSubmit={handleAddDomain} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">
              Provider Name <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              required
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              placeholder="e.g. JioCinema"
              className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">
              Authorized Root Domain <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              required
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="e.g. jiocinema.com"
              className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">
              Official Website (Optional)
            </label>
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://www.jiocinema.com"
              className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-ctl bg-accent hover:bg-accent-hover text-white text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{submitting ? "Allowlisting Domain..." : "Add to Allowlist"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Approved Providers Table */}
      <div className="rounded-card border border-border bg-surface overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <span className="text-xs font-semibold text-text">
            Allowlisted Providers & Domains ({providers.length})
          </span>
          <span className="text-[11px] text-faint">Configured in ProviderDomain registry</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-2 text-faint font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-4">Provider</th>
                <th className="py-2.5 px-4">Approved Domains</th>
                <th className="py-2.5 px-4">Catalog Usage</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Website</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted">
                    Loading providers...
                  </td>
                </tr>
              ) : providers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted">
                    No providers configured.
                  </td>
                </tr>
              ) : (
                providers.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="py-3 px-4 font-semibold text-text flex items-center gap-2">
                      <Globe className="w-4 h-4 text-accent" />
                      <span>{p.name}</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {p.domains && p.domains.length > 0 ? (
                          p.domains.map((d) => (
                            <span
                              key={d.id}
                              className="px-2 py-0.5 rounded text-[11px] font-mono bg-surface-2 text-text border border-border"
                            >
                              {d.domain}
                            </span>
                          ))
                        ) : (
                          <span className="text-faint text-[11px]">None</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-muted text-[11px]">
                      {p._count?.availability ?? 0} titles linked
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-success/10 text-success border border-success/20">
                        <ShieldCheck className="w-3 h-3" />
                        Allowlisted
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {p.website ? (
                        <a
                          href={p.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted hover:text-text inline-flex items-center gap-1 text-[11px]"
                        >
                          <span>Visit</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-faint">—</span>
                      )}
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
