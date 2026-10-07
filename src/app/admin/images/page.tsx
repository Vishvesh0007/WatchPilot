"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import {
  Image as ImageIcon,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  Copy,
  Check,
} from "lucide-react";

interface AssetRecord {
  id: string;
  url: string;
  kind: string;
  width?: number | null;
  height?: number | null;
  alt: string;
  source: string;
  licenseNote?: string | null;
  createdAt: string;
}

export default function AdminImagesPage() {
  const [assets, setAssets] = useState<AssetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Form states
  const [url, setUrl] = useState("");
  const [kind, setKind] = useState("poster");
  const [alt, setAlt] = useState("");
  const [source, setSource] = useState("LICENSED");
  const [licenseNote, setLicenseNote] = useState("");

  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  useEffect(() => {
    async function fetchAssets() {
      try {
        const res = await fetch("/api/v1/admin/assets");
        if (res.ok) {
          const data = await res.json();
          setAssets(data.assets || []);
        }
      } finally {
        setLoading(false);
      }
    }
    fetchAssets();
  }, []);

  const handleRegisterAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setErrorBanner(null);
    setSuccessBanner(null);

    // Frontend validation
    if (!alt.trim()) {
      setErrorBanner("Alt text is mandatory for accessibility and cannot be left blank.");
      setUploading(false);
      return;
    }

    try {
      const res = await fetch("/api/v1/admin/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          kind,
          alt: alt.trim(),
          source,
          licenseNote: licenseNote.trim() || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to register image asset");
      }

      setSuccessBanner("Image asset successfully registered and audit log updated.");
      setUrl("");
      setAlt("");
      setLicenseNote("");
      setAssets((prev) => [data.asset, ...prev]);
    } catch (err: any) {
      setErrorBanner(err.message || "Asset registration failed");
    } finally {
      setUploading(false);
    }
  };

  const copyUrl = (id: string, assetUrl: string) => {
    navigator.clipboard.writeText(assetUrl);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="flex flex-col gap-6 max-w-6xl">
      {/* Page Header */}
      <div className="flex flex-col gap-1 border-b border-border pb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
          <ImageIcon className="w-6 h-6 text-accent" />
          <span>Image Asset Manager & Crop Preview</span>
        </h1>
        <p className="text-xs text-muted">
          Manage lawful promotional art, backdrops, and banners with strict alt-text enforcement and
          provenance licensing.
        </p>
      </div>

      {/* Compliance Notice */}
      <div className="p-3.5 rounded-card border border-accent/20 bg-accent/5 flex items-start gap-2.5 text-xs text-muted">
        <ShieldCheck className="w-4 h-4 text-accent flex-shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-text block">Accessibility & Copyright Requirement:</span>
          Every image asset MUST include descriptive alt text and an authenticated license source (
          <code className="text-accent font-mono text-[11px]">PROVIDER</code>,{" "}
          <code className="text-accent font-mono text-[11px]">OWNED</code>, or{" "}
          <code className="text-accent font-mono text-[11px]">LICENSED</code>).
        </div>
      </div>

      {/* Banners */}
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

      {/* Upload & Crop Preview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Column */}
        <div className="lg:col-span-7 p-5 rounded-card border border-border bg-surface flex flex-col gap-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-faint flex items-center gap-2">
            <UploadCloud className="w-4 h-4 text-accent" />
            <span>Register Image Asset</span>
          </h2>

          <form onSubmit={handleRegisterAsset} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold text-text mb-1">
                Image URL (HTTPS or Cloud Storage)
              </label>
              <input
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://image.tmdb.org/t/p/w500/..."
                className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text placeholder:text-faint focus:outline-none focus:border-accent"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-text mb-1">Asset Kind</label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                >
                  <option value="poster">Poster (2:3)</option>
                  <option value="backdrop">Backdrop (16:9)</option>
                  <option value="banner">Banner Hero</option>
                  <option value="logo">Provider Logo</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text mb-1">
                  License Source <span className="text-destructive">*</span>
                </label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                >
                  <option value="LICENSED">LICENSED (Official Press Kit)</option>
                  <option value="PROVIDER">PROVIDER (TMDB Distribution)</option>
                  <option value="OWNED">OWNED (WatchPilot Original)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text mb-1">
                Accessibility Alt Text <span className="text-destructive">* (Required)</span>
              </label>
              <input
                type="text"
                required
                value={alt}
                onChange={(e) => setAlt(e.target.value)}
                placeholder="Detailed description of characters, scene, or layout for screen readers..."
                className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text placeholder:text-faint focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text mb-1">
                License Attribution Note (Optional)
              </label>
              <input
                type="text"
                value={licenseNote}
                onChange={(e) => setLicenseNote(e.target.value)}
                placeholder="e.g. Studio Ghibli official promotional distribution"
                className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text placeholder:text-faint focus:outline-none focus:border-accent"
              />
            </div>

            <button
              type="submit"
              disabled={uploading}
              className="mt-2 px-4 py-2.5 rounded-ctl bg-accent hover:bg-accent-hover text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <UploadCloud className="w-4 h-4" />
              <span>{uploading ? "Verifying & Saving..." : "Register Image Asset"}</span>
            </button>
          </form>
        </div>

        {/* Live Aspect Crop Previews Column */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="p-4 rounded-card border border-border bg-surface flex flex-col gap-3">
            <span className="text-xs font-semibold text-text">Live Aspect Crop Simulation</span>

            {/* Poster Preview (2:3) */}
            <div>
              <div className="text-[11px] text-faint mb-1.5 font-medium">
                Poster Preview (2:3 portrait)
              </div>
              <div className="relative w-32 h-48 rounded bg-surface-2 overflow-hidden border border-border mx-auto">
                {url ? (
                  <Image
                    src={url}
                    alt={alt || "Crop preview"}
                    fill
                    sizes="128px"
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-faint text-[10px] text-center p-2">
                    Enter image URL to view 2:3 crop
                  </div>
                )}
              </div>
            </div>

            {/* Backdrop Preview (16:9) */}
            <div>
              <div className="text-[11px] text-faint mb-1.5 font-medium">
                Backdrop Preview (16:9 widescreen)
              </div>
              <div className="relative w-full aspect-video rounded bg-surface-2 overflow-hidden border border-border">
                {url ? (
                  <Image
                    src={url}
                    alt={alt || "Backdrop preview"}
                    fill
                    sizes="350px"
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-faint text-[11px]">
                    Enter image URL to view 16:9 crop
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Asset Library Table */}
      <div className="rounded-card border border-border bg-surface overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <span className="text-xs font-semibold text-text">
            Registered Assets Library ({assets.length})
          </span>
          <span className="text-[11px] text-faint">Audited CDN and provider assets</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-2 text-faint font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-4">Preview</th>
                <th className="py-2.5 px-4">Kind</th>
                <th className="py-2.5 px-4">Alt Text (Accessibility)</th>
                <th className="py-2.5 px-4">Provenance</th>
                <th className="py-2.5 px-4">License Note</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted">
                    Loading asset library...
                  </td>
                </tr>
              ) : assets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted">
                    No image assets registered yet.
                  </td>
                </tr>
              ) : (
                assets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="py-2.5 px-4">
                      <div className="relative w-12 h-12 rounded bg-surface-2 overflow-hidden border border-border flex-shrink-0">
                        <Image
                          src={asset.url}
                          alt={asset.alt}
                          fill
                          sizes="48px"
                          className="object-cover"
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono uppercase text-[10px] text-faint">
                      {asset.kind}
                    </td>
                    <td className="py-2.5 px-4 max-w-[260px]">
                      <span className="line-clamp-2 text-text font-medium text-[11px]">
                        {asset.alt}
                      </span>
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-accent/10 text-accent">
                        {asset.source}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-faint text-[11px]">
                      {asset.licenseNote || "—"}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        onClick={() => copyUrl(asset.id, asset.url)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-2 hover:bg-border text-text transition-colors text-[11px]"
                        title="Copy Asset URL"
                      >
                        {copiedId === asset.id ? (
                          <>
                            <Check className="w-3 h-3 text-success" />
                            <span className="text-success">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy URL</span>
                          </>
                        )}
                      </button>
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
