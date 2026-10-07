"use client";

import { useState, useEffect } from "react";
import {
  FileText,
  Plus,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Globe,
  ExternalLink,
  BookOpen,
} from "lucide-react";
import Link from "next/link";
import { MIN_QUALITY_GATE_TITLES, MIN_QUALITY_GATE_INTRO_LENGTH } from "@/lib/seo";

interface LandingPageRecord {
  id: string;
  slug: string;
  title: string;
  intro: string;
  seoTitle?: string;
  seoDescription?: string;
  published: boolean;
  itemCount?: number;
  updatedAt: string;
}

export default function AdminLandingPagesPage() {
  const [pages, setPages] = useState<LandingPageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Form state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [intro, setIntro] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [itemCount, setItemCount] = useState<number>(0);
  const [published, setPublished] = useState<boolean>(false);
  const [formSubmitting, setFormSubmitting] = useState(false);

  useEffect(() => {
    fetchPages();
  }, []);

  async function fetchPages() {
    try {
      const res = await fetch("/api/v1/admin/landing-pages");
      if (res.ok) {
        const data = await res.json();
        setPages(data.pages || []);
      }
    } catch {
      setErrorBanner("Failed to load landing pages.");
    } finally {
      setLoading(false);
    }
  }

  const handleTogglePublish = async (page: LandingPageRecord) => {
    setErrorBanner(null);
    setSuccessBanner(null);
    const nextPublished = !page.published;

    try {
      const res = await fetch(`/api/v1/admin/landing-pages/${page.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          published: nextPublished,
          itemCount: page.itemCount ?? 8,
          intro: page.intro,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error?.message || `Update rejected with code ${res.status}`);
      }

      setSuccessBanner(
        `Landing page "${page.title}" ${nextPublished ? "published" : "unpublished"} successfully.`
      );
      fetchPages();
    } catch (err: any) {
      setErrorBanner(err.message || "Failed to update publishing state.");
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    setSuccessBanner(null);
    setFormSubmitting(true);

    try {
      const res = await fetch("/api/v1/admin/landing-pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          title,
          intro,
          seoTitle: seoTitle || undefined,
          seoDescription: seoDescription || undefined,
          published,
          itemCount,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error?.message || `Server rejected creation (${res.status})`);
      }

      setSuccessBanner(`Landing page "${title}" created successfully.`);
      setShowCreateModal(false);
      // Reset form
      setSlug("");
      setTitle("");
      setIntro("");
      setSeoTitle("");
      setSeoDescription("");
      setItemCount(0);
      setPublished(false);
      fetchPages();
    } catch (err: any) {
      setErrorBanner(err.message || "Failed to create landing page.");
    } finally {
      setFormSubmitting(false);
    }
  };

  const formIntroLength = intro.trim().length;
  const formPassesGate = itemCount >= MIN_QUALITY_GATE_TITLES && formIntroLength >= MIN_QUALITY_GATE_INTRO_LENGTH;

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-text">
            Landing Pages & Quality Gate Control
          </h1>
          <p className="text-sm text-muted mt-1">
            Manage high-intent discovery landing pages, enforce thin-content quality gates, and preview crawl status.
          </p>
        </div>

        <button
          type="button"
          id="admin-create-landing-btn"
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2 rounded-ctl bg-accent text-accent-ink font-semibold text-xs inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity w-fit shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>New Landing Page</span>
        </button>
      </div>

      {/* Notifications */}
      {successBanner && (
        <div className="p-4 rounded-card bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{successBanner}</span>
        </div>
      )}

      {errorBanner && (
        <div
          id="admin-quality-gate-error"
          className="p-4 rounded-card bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Quality Gate Policy Card */}
      <div className="rounded-card border border-border bg-surface p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-ctl bg-accent/15 text-accent border border-accent/25 mt-0.5">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-semibold text-text text-sm">Thin-Content Quality Gate (Sprint 5)</h2>
            <p className="text-muted mt-0.5">
              Landing pages and discovery routes are only indexable if they contain $\ge 8$ titles and a unique editorial intro ($\ge 50$ characters). Publishing is blocked server-side if thin.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-faint">
          <div>Min Titles: <strong className="text-text">{MIN_QUALITY_GATE_TITLES}</strong></div>
          <div>Min Intro Chars: <strong className="text-text">{MIN_QUALITY_GATE_INTRO_LENGTH}</strong></div>
        </div>
      </div>

      {/* Landing Pages Table */}
      <div className="rounded-card border border-border bg-surface overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <h3 className="font-bold text-sm text-text">Configured Landing Pages</h3>
          <span className="text-xs text-muted">{pages.length} total</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-muted">Loading landing pages...</div>
        ) : pages.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted">No landing pages found. Click &quot;New Landing Page&quot; to create one.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-2 text-muted border-b border-border">
                <tr>
                  <th className="py-3 px-4 font-medium">Page Title & Path</th>
                  <th className="py-3 px-4 font-medium">Titles Count</th>
                  <th className="py-3 px-4 font-medium">Quality Gate Status</th>
                  <th className="py-3 px-4 font-medium">State</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pages.map((p) => {
                  const items = p.itemCount ?? 8;
                  const passes = items >= MIN_QUALITY_GATE_TITLES && (p.intro || "").trim().length >= MIN_QUALITY_GATE_INTRO_LENGTH;

                  return (
                    <tr key={p.id} className="hover:bg-surface-2/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-text">{p.title}</div>
                        <div className="text-[11px] text-faint font-mono">/list/{p.slug}</div>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-text">
                        {items} titles
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-chip text-[10px] font-semibold ${
                            passes
                              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                              : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                          }`}
                        >
                          {passes ? "Passes Gate (Indexable)" : "Thin Content (noindex)"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-chip text-[10px] font-semibold uppercase tracking-wider ${
                            p.published
                              ? "bg-accent/15 text-accent border border-accent/25"
                              : "bg-surface-2 text-muted border border-border"
                          }`}
                        >
                          {p.published ? "Published" : "Draft"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2">
                        {p.published && (
                          <Link
                            href={`/list/${p.slug}`}
                            target="_blank"
                            className="p-1.5 rounded-ctl text-muted hover:text-text hover:bg-surface-2 inline-flex items-center"
                            title="View Public Page"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(p)}
                          className="px-2.5 py-1 rounded-ctl border border-border text-xs font-medium hover:bg-surface-2 transition-colors text-text"
                        >
                          {p.published ? "Unpublish" : "Publish"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-dialog border border-border bg-surface p-6 shadow-2xl flex flex-col gap-5">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-display font-bold text-base text-text">Create Landing Page</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-muted hover:text-text text-xs"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="flex flex-col gap-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="create-title" className="font-medium text-text">Title</label>
                  <input
                    id="create-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Best Sci-Fi Anime"
                    className="h-9 px-3 rounded-field bg-surface-2 border border-border text-text focus:outline-none focus:border-accent"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="create-slug" className="font-medium text-text">Slug</label>
                  <input
                    id="create-slug"
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
                    placeholder="best-sci-fi-anime"
                    className="h-9 px-3 rounded-field bg-surface-2 border border-border text-text font-mono focus:outline-none focus:border-accent"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex justify-between items-center">
                  <label htmlFor="create-intro" className="font-medium text-text">Editorial Intro</label>
                  <span className={`text-[10px] ${formIntroLength >= MIN_QUALITY_GATE_INTRO_LENGTH ? "text-emerald-400" : "text-amber-400"}`}>
                    {formIntroLength} / {MIN_QUALITY_GATE_INTRO_LENGTH} chars min
                  </span>
                </div>
                <textarea
                  id="create-intro"
                  required
                  rows={3}
                  value={intro}
                  onChange={(e) => setIntro(e.target.value)}
                  placeholder="Unique editorial introduction (at least 50 characters required for indexable publish)..."
                  className="p-3 rounded-field bg-surface-2 border border-border text-text focus:outline-none focus:border-accent leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="create-items" className="font-medium text-text">Associated Titles</label>
                  <input
                    id="create-items"
                    type="number"
                    min={0}
                    value={itemCount}
                    onChange={(e) => setItemCount(parseInt(e.target.value, 10) || 0)}
                    className="h-9 px-3 rounded-field bg-surface-2 border border-border text-text focus:outline-none focus:border-accent"
                  />
                  <span className={`text-[10px] ${itemCount >= MIN_QUALITY_GATE_TITLES ? "text-emerald-400" : "text-amber-400"}`}>
                    Min {MIN_QUALITY_GATE_TITLES} titles to publish
                  </span>
                </div>
                <div className="flex flex-col justify-center gap-1.5 pt-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      id="create-published-checkbox"
                      type="checkbox"
                      checked={published}
                      onChange={(e) => setPublished(e.target.checked)}
                      className="rounded border-border text-accent focus:ring-accent"
                    />
                    <span className="font-medium text-text">Publish Immediately</span>
                  </label>
                  <span className="text-[10px] text-faint">
                    {published && !formPassesGate ? "Will be rejected by server (thin content)" : ""}
                  </span>
                </div>
              </div>

              {/* Quality Gate Preview Callout */}
              <div
                className={`p-3 rounded-card border text-[11px] flex items-center gap-2 ${
                  formPassesGate
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                    : "bg-amber-500/10 border-amber-500/30 text-amber-400"
                }`}
              >
                {formPassesGate ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Quality Gate Passed: Page will be indexable when published.</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Quality Gate Incomplete: Server blocks publishing until titles $\ge 8$ and intro $\ge 50$ chars.</span>
                  </>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3 py-2 rounded-ctl border border-border text-muted hover:text-text"
                >
                  Cancel
                </button>
                <button
                  id="admin-submit-landing-btn"
                  type="submit"
                  disabled={formSubmitting}
                  className="px-4 py-2 rounded-ctl bg-accent text-accent-ink font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {formSubmitting ? "Saving..." : "Save Landing Page"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
