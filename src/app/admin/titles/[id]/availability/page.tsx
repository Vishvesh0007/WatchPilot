"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Tv,
  Plus,
  Trash2,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  AlertCircle,
  CheckCircle2,
  Lock,
} from "lucide-react";

interface AvailabilityItem {
  id: string;
  provider: { name: string; website?: string | null };
  type: string;
  region: string;
  url: string;
  quality?: string | null;
  audio?: string | null;
  price?: number | null;
  currency?: string | null;
  lastCheckedAt?: string;
  source?: string;
}

interface TitleAvailabilityProps {
  params: Promise<{ id: string }>;
}

export default function TitleAvailabilityEditorPage({ params }: TitleAvailabilityProps) {
  const { id } = use(params);

  const [titleName, setTitleName] = useState("Loading...");
  const [items, setItems] = useState<AvailabilityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form states
  const [formProvider, setFormProvider] = useState("Netflix");
  const [formType, setFormType] = useState("SUBSCRIPTION");
  const [formRegion, setFormRegion] = useState("IN");
  const [formUrl, setFormUrl] = useState("");
  const [formQuality, setFormQuality] = useState("HD");
  const [formPrice, setFormPrice] = useState("");
  const [formCurrency, setFormCurrency] = useState("INR");

  // Notifications
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [metaRes, availRes] = await Promise.all([
          fetch(`/api/v1/admin/media/${id}`),
          fetch(`/api/v1/admin/media/${id}/availability`),
        ]);

        if (metaRes.ok) {
          const metaData = await metaRes.json();
          setTitleName(metaData.media?.title || id);
        }

        if (availRes.ok) {
          const availData = await availRes.json();
          setItems(availData.availability || []);
        }
      } catch (err: any) {
        setErrorBanner("Failed to load title availability data.");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [id]);

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdding(true);
    setErrorBanner(null);
    setSuccessBanner(null);

    try {
      const res = await fetch(`/api/v1/admin/media/${id}/availability`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: formProvider,
          type: formType,
          region: formRegion,
          url: formUrl.trim(),
          quality: formQuality,
          price: formPrice ? parseFloat(formPrice) : null,
          currency: formCurrency,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        // Show security / allowlist rejection reason
        const reason =
          data.message ||
          (data.details && data.details[0]) ||
          "Watch URL violates allowlist security policies.";
        setErrorBanner(`Security Check Rejected: ${reason}`);
        return;
      }

      setSuccessBanner(
        `Verified & saved: Watch link for ${formProvider} (${formRegion}) added to catalog.`
      );
      setFormUrl("");
      setItems((prev) => [...prev, data.availability]);
    } catch (err: any) {
      setErrorBanner(err.message || "Failed to add availability link");
    } finally {
      setAdding(false);
    }
  };

  const handleDeleteLink = async (availId: string) => {
    if (!confirm("Are you sure you want to remove this availability record?")) return;
    setDeletingId(availId);
    setErrorBanner(null);

    try {
      const res = await fetch(`/api/v1/admin/media/${id}/availability?availabilityId=${availId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to remove availability link");
      }

      setItems((prev) => prev.filter((i) => i.id !== availId));
      setSuccessBanner("Availability link removed successfully.");
    } catch (err: any) {
      setErrorBanner(err.message || "Failed to delete link");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <Link
            href={`/admin/titles/${id}`}
            className="p-1.5 rounded-ctl border border-border bg-surface text-muted hover:text-text transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-display text-xl font-bold text-text flex items-center gap-2">
              <Tv className="w-5 h-5 text-accent" />
              <span>Where to Watch: {titleName}</span>
            </h1>
            <p className="text-[11px] text-muted">
              Manage lawful provider destinations with real-time allowlist domain verification.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/title/${id}#availability`}
            target="_blank"
            className="px-3 py-1.5 rounded-ctl border border-border bg-surface hover:bg-surface-2 text-muted hover:text-text text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View on Public Page</span>
          </Link>
        </div>
      </div>

      {/* Safety Guardrail Alert */}
      <div className="p-4 rounded-card border border-accent/20 bg-accent/5 flex items-start gap-3 text-xs">
        <ShieldCheck className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
        <div className="flex flex-col gap-1 text-muted leading-relaxed">
          <span className="font-semibold text-text">Zero-Piracy Domain Enforcement</span>
          <span>
            Every destination URL is strictly verified against allowlisted streaming provider
            domains (`netflix.com`, `crunchyroll.com`, `primevideo.com`, etc.). Shortened links
            (bit.ly, tinyurl), unencrypted HTTP links, raw IP addresses, and unauthorized hosts are
            automatically blocked by server-side security policies.
          </span>
        </div>
      </div>

      {/* Dynamic Feedback Banners */}
      {errorBanner && (
        <div
          role="alert"
          className="p-4 rounded-card bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold">Watch Link Validation Failed</span>
            <span>{errorBanner}</span>
          </div>
        </div>
      )}

      {successBanner && (
        <div
          role="status"
          className="p-3 rounded-card bg-success/10 border border-success/30 text-success text-xs flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{successBanner}</span>
        </div>
      )}

      {/* Add New Availability Link Card */}
      <div className="p-5 rounded-card border border-border bg-surface flex flex-col gap-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-faint flex items-center gap-2">
          <Plus className="w-4 h-4 text-accent" />
          <span>Add Legal Streaming / Purchase Destination</span>
        </h2>

        <form onSubmit={handleAddLink} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">
              Provider Platform
            </label>
            <select
              value={formProvider}
              onChange={(e) => setFormProvider(e.target.value)}
              className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
            >
              <option value="Netflix">Netflix</option>
              <option value="Crunchyroll">Crunchyroll</option>
              <option value="Amazon Prime Video">Amazon Prime Video</option>
              <option value="Disney+ Hotstar">Disney+ Hotstar</option>
              <option value="JioCinema">JioCinema</option>
              <option value="SonyLIV">SonyLIV</option>
              <option value="MUBI">MUBI</option>
              <option value="Zee5">Zee5</option>
              <option value="Apple TV">Apple TV</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">
              Availability Type
            </label>
            <select
              value={formType}
              onChange={(e) => setFormType(e.target.value)}
              className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
            >
              <option value="SUBSCRIPTION">Subscription (SVOD)</option>
              <option value="FREE">Free</option>
              <option value="ADS">Free with Ads (AVOD)</option>
              <option value="RENT">Rent (TVOD)</option>
              <option value="BUY">Buy (EST)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-muted mb-1">Region Code</label>
            <select
              value={formRegion}
              onChange={(e) => setFormRegion(e.target.value)}
              className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
            >
              <option value="IN">India (IN)</option>
              <option value="US">United States (US)</option>
              <option value="JP">Japan (JP)</option>
              <option value="GB">United Kingdom (GB)</option>
              <option value="CA">Canada (CA)</option>
              <option value="AU">Australia (AU)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-medium text-muted mb-1">
              Watch Page HTTPS URL (Must match approved provider domain)
            </label>
            <input
              type="url"
              required
              value={formUrl}
              onChange={(e) => setFormUrl(e.target.value)}
              placeholder="https://www.netflix.com/title/60023642"
              className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text placeholder:text-faint focus:outline-none focus:border-accent"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-muted mb-1">Quality</label>
              <input
                type="text"
                value={formQuality}
                onChange={(e) => setFormQuality(e.target.value)}
                placeholder="HD / 4K"
                className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-muted mb-1">Price (Opt)</label>
              <input
                type="number"
                step="0.01"
                value={formPrice}
                onChange={(e) => setFormPrice(e.target.value)}
                placeholder="120"
                className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={adding}
              className="px-4 py-2 rounded-ctl bg-accent hover:bg-accent-hover text-white text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{adding ? "Validating & Adding..." : "Verify & Add Link"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Existing Availability Links Table */}
      <div className="rounded-card border border-border bg-surface overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <span className="text-xs font-semibold text-text">
            Active Legal Links ({items.length})
          </span>
          <span className="text-[11px] text-faint">
            Aggregated from verified adapters and manual admin entries
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-2 text-faint font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-4">Provider</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Region</th>
                <th className="py-2.5 px-4">Verified URL</th>
                <th className="py-2.5 px-4">Quality</th>
                <th className="py-2.5 px-4">Last Checked</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted">
                    Loading availability links...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted">
                    No legal availability links recorded for this title yet.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="py-2.5 px-4 font-semibold text-text">
                      {item.provider?.name || "Provider"}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-surface-2 text-muted border border-border">
                        {item.type}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono font-medium text-text">{item.region}</td>
                    <td className="py-2.5 px-4">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-accent hover:underline inline-flex items-center gap-1 font-mono text-[11px] max-w-[200px] truncate"
                        title={item.url}
                      >
                        <span className="truncate">{item.url}</span>
                        <ExternalLink className="w-3 h-3 flex-shrink-0" />
                      </a>
                    </td>
                    <td className="py-2.5 px-4 text-faint">{item.quality || "HD"}</td>
                    <td className="py-2.5 px-4 text-[11px] text-faint">
                      {item.lastCheckedAt
                        ? new Date(item.lastCheckedAt).toLocaleDateString()
                        : "Recent"}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={async () => {
                            try {
                              const res = await fetch(`/api/v1/admin/availability/${item.id}/recheck`, {
                                method: "POST",
                              });
                              if (res.ok) {
                                const data = await res.json();
                                setItems((prev) =>
                                  prev.map((i) =>
                                    i.id === item.id ? { ...i, lastCheckedAt: data.lastCheckedAt } : i
                                  )
                                );
                                setSuccessBanner(`Refreshed check timestamp for ${item.provider.name}.`);
                                setTimeout(() => setSuccessBanner(null), 3000);
                              }
                            } catch {
                              setErrorBanner("Failed to recheck link.");
                            }
                          }}
                          className="p-1 rounded text-accent/80 hover:text-accent hover:bg-accent/10 transition-colors"
                          title="Recheck Link Now"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteLink(item.id)}
                          disabled={deletingId === item.id}
                          className="p-1 rounded text-destructive/70 hover:text-destructive hover:bg-destructive/10 transition-colors"
                          title="Delete availability link"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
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
