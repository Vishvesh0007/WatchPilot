"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Save, Tv, ExternalLink, Lock, Check, AlertCircle } from "lucide-react";
import { GenreMultiSelect, MoodMultiSelect, LanguageMultiSelect } from "@/components/admin/GenreMultiSelect";

interface TitleEditProps {
  params: Promise<{ id: string }>;
}

export default function AdminTitleEditPage({ params }: TitleEditProps) {
  const { id } = use(params);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    type: "",
    title: "",
    originalTitle: "",
    synopsis: "",
    runtimeMinutes: 0,
    rating: "",
    posterUrl: "",
    backdropUrl: "",
    watchNowLink: "",
    downloadLink: "",
    torrentLink: "",
    hidden: false,
    lockedFields: [] as string[],
    genreIds: [] as string[],
    moodIds: [] as string[],
    originalLanguageIds: [] as string[],
    audioLanguageIds: [] as string[],
    subtitleLanguageIds: [] as string[],
  });

  const availableLockFields = [
    { key: "title", label: "Title" },
    { key: "synopsis", label: "Synopsis" },
    { key: "posterUrl", label: "Poster URL" },
    { key: "backdropUrl", label: "Backdrop URL" },
    { key: "runtimeMinutes", label: "Runtime" },
  ];

  useEffect(() => {
    async function loadTitle() {
      try {
        const res = await fetch(`/api/v1/admin/media/${id}`, { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load title details");
        const data = await res.json();
        const m = data.media;
        setFormData({
          type: m.type || "",
          title: m.title || "",
          originalTitle: m.originalTitle || "",
          synopsis: m.synopsis || "",
          runtimeMinutes: m.runtimeMinutes || 0,
          rating: m.rating !== null && m.rating !== undefined ? String(m.rating) : "",
          posterUrl: m.posterUrl || "",
          backdropUrl: m.backdropUrl || "",
          watchNowLink: m.watchNowLink || "",
          downloadLink: m.downloadLink || "",
          torrentLink: m.torrentLink || "",
          hidden: Boolean(m.hidden),
          lockedFields: Array.isArray(m.lockedFields) ? m.lockedFields : [],
          genreIds: Array.isArray(m.genreIds)
            ? m.genreIds
            : Array.isArray(m.genres)
              ? m.genres
                  .map((g: { genreId?: string; id?: string }) => g.genreId || g.id)
                  .filter((val: unknown): val is string => typeof val === "string")
              : [],
          moodIds: Array.isArray(m.moodIds)
            ? m.moodIds
            : Array.isArray(m.moods)
              ? m.moods
                  .map((md: { moodId?: string; id?: string }) => md.moodId || md.id)
                  .filter((val: unknown): val is string => typeof val === "string")
              : [],
          originalLanguageIds: Array.isArray(m.originalLanguageIds)
            ? m.originalLanguageIds
            : [],
          audioLanguageIds: Array.isArray(m.audioLanguageIds)
            ? m.audioLanguageIds
            : [],
          subtitleLanguageIds: Array.isArray(m.subtitleLanguageIds)
            ? m.subtitleLanguageIds
            : [],
        });
      } catch (err: any) {
        setErrorMsg(err.message || "Failed to load title");
      } finally {
        setLoading(false);
      }
    }
    loadTitle();
  }, [id]);

  const toggleLockedField = (field: string) => {
    setFormData((prev) => {
      const isLocked = prev.lockedFields.includes(field);
      return {
        ...prev,
        lockedFields: isLocked
          ? prev.lockedFields.filter((f) => f !== field)
          : [...prev.lockedFields, field],
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      const payload: Record<string, unknown> = {
        title: formData.title,
        originalTitle: formData.originalTitle || null,
        synopsis: formData.synopsis || null,
        runtimeMinutes: Number(formData.runtimeMinutes) || null,
        rating: formData.rating.trim() !== "" ? parseFloat(formData.rating) : null,
        posterUrl: formData.posterUrl || null,
        backdropUrl: formData.backdropUrl || null,
        hidden: formData.hidden,
        lockedFields: formData.lockedFields,
        genreIds: formData.genreIds,
        moodIds: formData.moodIds,
        originalLanguageIds: formData.originalLanguageIds,
        audioLanguageIds: formData.audioLanguageIds,
        subtitleLanguageIds: formData.subtitleLanguageIds,
      };

      if (formData.type === "MOVIE") {
        payload.watchNowLink = formData.watchNowLink.trim() || null;
        payload.downloadLink = formData.downloadLink.trim() || null;
        payload.torrentLink = formData.torrentLink.trim() || null;
      }

      const res = await fetch(`/api/v1/admin/media/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error?.message || resData.message || "Failed to save title");
      }

      if (resData.media) {
        const m = resData.media;
        setFormData((prev) => ({
          ...prev,
          title: m.title ?? prev.title,
          originalTitle: m.originalTitle ?? "",
          synopsis: m.synopsis ?? "",
          runtimeMinutes: m.runtimeMinutes ?? 0,
          rating: m.rating !== null && m.rating !== undefined ? String(m.rating) : "",
          posterUrl: m.posterUrl ?? "",
          backdropUrl: m.backdropUrl ?? "",
          watchNowLink: m.watchNowLink ?? "",
          downloadLink: m.downloadLink ?? "",
          torrentLink: m.torrentLink ?? "",
          hidden: Boolean(m.hidden),
          lockedFields: Array.isArray(m.lockedFields) ? m.lockedFields : prev.lockedFields,
          genreIds: Array.isArray(m.genreIds) ? m.genreIds : prev.genreIds,
          moodIds: Array.isArray(m.moodIds) ? m.moodIds : prev.moodIds,
          originalLanguageIds: Array.isArray(m.originalLanguageIds)
            ? m.originalLanguageIds
            : prev.originalLanguageIds,
          audioLanguageIds: Array.isArray(m.audioLanguageIds)
            ? m.audioLanguageIds
            : prev.audioLanguageIds,
          subtitleLanguageIds: Array.isArray(m.subtitleLanguageIds)
            ? m.subtitleLanguageIds
            : prev.subtitleLanguageIds,
        }));
      }

      setSuccessMsg("Title metadata saved successfully and audit log recorded.");
    } catch (err: any) {
      setErrorMsg(err.message || "Could not save changes");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-muted text-xs">Loading title metadata...</div>;
  }

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      {/* Top Breadcrumb & Actions */}
      <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/titles"
            className="p-1.5 rounded-ctl border border-border bg-surface text-muted hover:text-text transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-display text-xl font-bold text-text">
              Edit Title: {formData.title}
            </h1>
            <p className="text-[11px] text-muted">ID: {id}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/admin/titles/${id}/availability`}
            className="px-3 py-1.5 rounded-ctl border border-border bg-surface hover:bg-surface-2 text-text text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <Tv className="w-3.5 h-3.5 text-accent" />
            <span>Where to Watch</span>
          </Link>
          <Link
            href={`/title/${id}`}
            target="_blank"
            className="px-3 py-1.5 rounded-ctl border border-border bg-surface hover:bg-surface-2 text-muted hover:text-text text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Live</span>
          </Link>
        </div>
      </div>

      {/* Status Messages */}
      {successMsg && (
        <div className="p-3 rounded-ctl bg-success/10 border border-success/30 text-success text-xs flex items-center gap-2">
          <Check className="w-4 h-4 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-ctl bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Editor Form */}
      <form onSubmit={handleSave} className="flex flex-col gap-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left Column: Core Fields */}
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold text-text mb-1">
                English / Primary Title
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-3 py-2 rounded-ctl bg-surface border border-border text-xs text-text focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text mb-1">
                Original Title (e.g. Romaji / Native)
              </label>
              <input
                type="text"
                value={formData.originalTitle}
                onChange={(e) => setFormData({ ...formData, originalTitle: e.target.value })}
                className="w-full px-3 py-2 rounded-ctl bg-surface border border-border text-xs text-text focus:outline-none focus:border-accent"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-text mb-1">
                  Runtime (minutes)
                </label>
                <input
                  type="number"
                  value={formData.runtimeMinutes}
                  onChange={(e) =>
                    setFormData({ ...formData, runtimeMinutes: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-ctl bg-surface border border-border text-xs text-text focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-text mb-1">
                  Rating (0.0 - 10.0)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  placeholder="e.g. 8.5"
                  value={formData.rating}
                  onChange={(e) =>
                    setFormData({ ...formData, rating: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-ctl bg-surface border border-border text-xs text-text focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text mb-1">
                Synopsis / Story Summary
              </label>
              <textarea
                rows={5}
                value={formData.synopsis}
                onChange={(e) => setFormData({ ...formData, synopsis: e.target.value })}
                className="w-full px-3 py-2 rounded-ctl bg-surface border border-border text-xs text-text focus:outline-none focus:border-accent"
              />
            </div>

            {/* Visibility Toggle */}
            <div className="p-3 rounded-card border border-border bg-surface flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-text block">Catalog Visibility</span>
                <span className="text-[11px] text-muted">
                  Hide title from public search and recommendations
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.hidden}
                  onChange={(e) => setFormData({ ...formData, hidden: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-surface-2 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-destructive"></div>
              </label>
            </div>

            {/* Genres & Moods Assignment */}
            <div className="p-4 rounded-card border border-border bg-surface flex flex-col gap-4">
              <GenreMultiSelect
                selectedIds={formData.genreIds}
                onChange={(genreIds) => setFormData({ ...formData, genreIds })}
              />
              <MoodMultiSelect
                selectedIds={formData.moodIds}
                onChange={(moodIds) => setFormData({ ...formData, moodIds })}
              />
              <div className="pt-2 border-t border-border/60 flex flex-col gap-3">
                <div className="text-[11px] font-semibold text-muted uppercase tracking-wider">
                  Languages (Original, Audio / Dubbed, Subtitles)
                </div>
                <LanguageMultiSelect
                  label="Original Language(s)"
                  selectedIds={formData.originalLanguageIds}
                  onChange={(originalLanguageIds) =>
                    setFormData({ ...formData, originalLanguageIds })
                  }
                />
                <LanguageMultiSelect
                  label="Audio / Dubbed Languages"
                  selectedIds={formData.audioLanguageIds}
                  onChange={(audioLanguageIds) =>
                    setFormData({ ...formData, audioLanguageIds })
                  }
                />
                <LanguageMultiSelect
                  label="Subtitle Languages"
                  selectedIds={formData.subtitleLanguageIds}
                  onChange={(subtitleLanguageIds) =>
                    setFormData({ ...formData, subtitleLanguageIds })
                  }
                />
              </div>
            </div>

            {formData.type === "MOVIE" && (
              <div className="p-4 rounded-card border border-border bg-surface flex flex-col gap-3">
                <div className="text-xs font-semibold text-text">
                  Movie Watch Now &amp; Distribution Links
                </div>
                <p className="text-[11px] text-muted leading-relaxed">
                  Optional external Watch Now link (any valid HTTP or HTTPS URL) and authorized
                  Download / Torrent links. Clear a field to remove the link.
                </p>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="edit-watch-now-link"
                      className="block text-xs font-semibold text-text"
                    >
                      Watch Now Link
                    </label>
                    {formData.watchNowLink && (
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, watchNowLink: "" })}
                        className="text-[11px] text-muted hover:text-text underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <input
                    id="edit-watch-now-link"
                    type="url"
                    value={formData.watchNowLink}
                    onChange={(e) => setFormData({ ...formData, watchNowLink: e.target.value })}
                    placeholder="Paste any movie watching link here."
                    className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="edit-download-link"
                      className="block text-xs font-semibold text-text"
                    >
                      Download Link
                    </label>
                    {formData.downloadLink && (
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, downloadLink: "" })}
                        className="text-[11px] text-muted hover:text-text underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <input
                    id="edit-download-link"
                    type="url"
                    value={formData.downloadLink}
                    onChange={(e) => setFormData({ ...formData, downloadLink: e.target.value })}
                    placeholder="Enter movie download URL"
                    className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="edit-torrent-link"
                      className="block text-xs font-semibold text-text"
                    >
                      Torrent Link
                    </label>
                    {formData.torrentLink && (
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, torrentLink: "" })}
                        className="text-[11px] text-muted hover:text-text underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <input
                    id="edit-torrent-link"
                    type="text"
                    value={formData.torrentLink}
                    onChange={(e) => setFormData({ ...formData, torrentLink: e.target.value })}
                    placeholder="Enter torrent URL or magnet link"
                    className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Visual Assets & Locked Fields */}
          <div className="flex flex-col gap-4">
            {/* Poster URL & 2:3 Preview */}
            <div className="p-4 rounded-card border border-border bg-surface flex flex-col gap-3">
              <label className="block text-xs font-semibold text-text">
                Poster Image URL (2:3 Aspect Ratio)
              </label>
              <input
                type="url"
                value={formData.posterUrl}
                onChange={(e) => setFormData({ ...formData, posterUrl: e.target.value })}
                placeholder="https://image.tmdb.org/t/p/w500/..."
                className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
              />
              <div className="flex items-center gap-3">
                <div className="relative w-16 h-24 rounded bg-surface-2 overflow-hidden border border-border flex-shrink-0">
                  {formData.posterUrl ? (
                    <Image
                      src={formData.posterUrl}
                      alt="Poster Preview"
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-faint text-[10px]">
                      No poster
                    </div>
                  )}
                </div>
                <div className="text-[11px] text-muted leading-relaxed">
                  Posters are rendered in standard 2:3 vertical proportion across grids and rails.
                </div>
              </div>
            </div>

            {/* Backdrop URL & 16:9 Preview */}
            <div className="p-4 rounded-card border border-border bg-surface flex flex-col gap-3">
              <label className="block text-xs font-semibold text-text">
                Backdrop Image URL (16:9 Aspect Ratio)
              </label>
              <input
                type="url"
                value={formData.backdropUrl}
                onChange={(e) => setFormData({ ...formData, backdropUrl: e.target.value })}
                placeholder="https://image.tmdb.org/t/p/original/..."
                className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
              />
              <div className="relative w-full aspect-video rounded bg-surface-2 overflow-hidden border border-border">
                {formData.backdropUrl ? (
                  <Image
                    src={formData.backdropUrl}
                    alt="Backdrop Preview"
                    fill
                    sizes="400px"
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-faint text-xs">
                    No backdrop preview
                  </div>
                )}
              </div>
            </div>

            {/* Locked Fields Configuration */}
            <div className="p-4 rounded-card border border-warning/30 bg-warning/5 flex flex-col gap-3">
              <div className="flex items-center gap-2 text-warning font-semibold text-xs">
                <Lock className="w-4 h-4" />
                <span>Protected Fields (lockedFields)</span>
              </div>
              <p className="text-[11px] text-muted leading-relaxed">
                Check any fields that should never be overwritten by background scraper sync jobs
                or external catalog imports.
              </p>
              <div className="grid grid-cols-2 gap-2 mt-1">
                {availableLockFields.map((f) => {
                  const isLocked = formData.lockedFields.includes(f.key);
                  return (
                    <label
                      key={f.key}
                      onClick={() => toggleLockedField(f.key)}
                      className={`flex items-center gap-2 p-2 rounded-ctl border text-xs cursor-pointer select-none transition-colors ${
                        isLocked
                          ? "bg-warning/20 border-warning/50 text-text font-medium"
                          : "bg-surface border-border text-muted hover:text-text"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isLocked}
                        onChange={() => {}}
                        className="rounded border-border text-warning focus:ring-warning"
                      />
                      <span>{f.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Submit Bar */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
          <Link
            href="/admin/titles"
            className="px-4 py-2 rounded-ctl border border-border text-xs text-muted hover:text-text font-medium transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-ctl bg-accent hover:bg-accent-hover text-white text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
