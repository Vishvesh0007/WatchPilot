"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import {
  Megaphone,
  Plus,
  Trash2,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Calendar,
  X,
  Layers,
} from "lucide-react";

interface BannerItem {
  id: string;
  title: string;
  slot: "HOME_BANNER" | "RAIL_SLOT";
  linkUrl: string;
  rel: string;
  active: boolean;
  position: number;
  startsAt?: string | null;
  endsAt?: string | null;
  asset: {
    id: string;
    url: string;
    alt: string;
  };
}

export default function AdminBannersPage() {
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form state
  const [formTitle, setFormTitle] = useState("");
  const [formSlot, setFormSlot] = useState<"HOME_BANNER" | "RAIL_SLOT">("HOME_BANNER");
  const [formLink, setFormLink] = useState("");
  const [formAssetUrl, setFormAssetUrl] = useState("");
  const [formAltText, setFormAltText] = useState("");

  const loadBanners = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/banners");
      if (res.ok) {
        const data = await res.json();
        setBanners(data.banners || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBanners();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/v1/admin/banners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formTitle.trim(),
          slot: formSlot,
          linkUrl: formLink.trim(),
          assetUrl: formAssetUrl.trim(),
          altText: formAltText.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error?.message || "Failed to create banner");
      }

      setSuccessMsg("Banner published successfully with sponsored attributes.");
      setModalOpen(false);
      setFormTitle("");
      setFormLink("");
      setFormAssetUrl("");
      setFormAltText("");
      loadBanners();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to create banner");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to remove this promotion banner?")) return;
    try {
      const res = await fetch(`/api/v1/admin/banners?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        setBanners((prev) => prev.filter((b) => b.id !== id));
        setSuccessMsg("Banner removed.");
        setTimeout(() => setSuccessMsg(null), 3000);
      }
    } catch {
      setErrorMsg("Failed to delete banner.");
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
            <Megaphone className="w-6 h-6 text-accent" />
            <span>Banners & Promotions</span>
          </h1>
          <p className="text-xs text-muted mt-1">
            Manage sponsored promos and home hero banners. All outbound links automatically enforce
            <code className="text-accent ml-1 font-mono">rel=&quot;noopener noreferrer sponsored&quot;</code> and the statutory &quot;Advertisement&quot; label.
          </p>
        </div>
        <button
          onClick={() => {
            setModalOpen(true);
            setErrorMsg(null);
          }}
          className="px-3.5 py-2 rounded-ctl bg-accent text-accent-contrast font-medium text-xs flex items-center gap-2 hover:opacity-90 transition-opacity self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Promo Banner</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)}><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Banners List */}
      <div className="rounded-card border border-border bg-surface overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-muted">Loading banners...</div>
        ) : banners.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted">
            No promotion banners configured yet.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {banners.map((b) => (
              <div key={b.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-surface-2/40 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="relative w-24 h-14 rounded bg-surface-2 overflow-hidden flex-shrink-0 border border-border">
                    {b.asset?.url ? (
                      <Image
                        src={b.asset.url}
                        alt={b.asset.alt || b.title}
                        fill
                        className="object-cover"
                        sizes="96px"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-faint text-[10px]">
                        No image
                      </div>
                    )}
                    <span className="absolute bottom-1 right-1 px-1 py-0.2 rounded bg-black/80 text-[8px] font-bold text-white tracking-wider">
                      AD
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-text text-xs">{b.title}</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-surface-2 text-faint border border-border">
                        {b.slot === "HOME_BANNER" ? "Home Top Banner" : "Rail Slot"}
                      </span>
                    </div>
                    <div className="text-[11px] text-muted flex items-center gap-2">
                      <a
                        href={b.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-accent hover:underline inline-flex items-center gap-1 font-mono text-[10px]"
                      >
                        <span>{b.linkUrl}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <span>•</span>
                      <span className="text-faint font-mono text-[10px]">rel=&quot;{b.rel || "sponsored"}&quot;</span>
                    </div>
                    <span className="text-[10px] text-faint italic truncate max-w-sm">
                      Alt: &ldquo;{b.asset?.alt}&rdquo;
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end md:self-auto">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    Active
                  </span>
                  <button
                    onClick={() => handleDelete(b.id)}
                    className="p-1.5 rounded text-destructive/70 hover:text-destructive hover:bg-destructive/10 transition-colors"
                    title="Delete banner"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Creation Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-surface border border-border rounded-card p-6 max-w-md w-full shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-semibold text-sm text-text flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-accent" />
                <span>Create Promotion Banner</span>
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-muted hover:text-text">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <div>
                <label className="text-[11px] font-semibold text-text uppercase tracking-wider block mb-1">
                  Campaign Title
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Crunchyroll Anime Festival 2026"
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-text uppercase tracking-wider block mb-1">
                  Slot Position
                </label>
                <select
                  value={formSlot}
                  onChange={(e) => setFormSlot(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                >
                  <option value="HOME_BANNER">Home Top Banner</option>
                  <option value="RAIL_SLOT">Discovery Rail Slot</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-text uppercase tracking-wider block mb-1">
                  Destination URL (Verified HTTPS Only)
                </label>
                <input
                  type="url"
                  value={formLink}
                  onChange={(e) => setFormLink(e.target.value)}
                  placeholder="https://www.crunchyroll.com/event"
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent font-mono"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-text uppercase tracking-wider block mb-1">
                  Banner Image URL
                </label>
                <input
                  type="url"
                  value={formAssetUrl}
                  onChange={(e) => setFormAssetUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent font-mono"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-text uppercase tracking-wider block mb-1">
                  Mandatory Accessibility Alt Text
                </label>
                <input
                  type="text"
                  value={formAltText}
                  onChange={(e) => setFormAltText(e.target.value)}
                  placeholder="Detailed graphic description for screen-readers"
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-border mt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 rounded-ctl bg-surface-2 text-muted text-xs hover:text-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded-ctl bg-accent text-accent-contrast font-medium text-xs hover:opacity-90 disabled:opacity-50"
                >
                  {submitting ? "Publishing..." : "Publish Banner"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
