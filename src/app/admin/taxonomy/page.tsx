"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Tags,
  Plus,
  Trash2,
  CheckCircle2,
  X,
  Smile,
  Compass,
  Globe,
  Edit2,
  Search,
  AlertCircle,
} from "lucide-react";

interface TaxonomyItem {
  id: string;
  name: string;
  slug: string;
  code?: string | null;
  count: number;
}

export default function AdminTaxonomyPage() {
  const [activeTab, setActiveTab] = useState<"genres" | "moods" | "languages">("genres");
  const [genres, setGenres] = useState<TaxonomyItem[]>([]);
  const [moods, setMoods] = useState<TaxonomyItem[]>([]);
  const [languages, setLanguages] = useState<TaxonomyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Add / Edit modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TaxonomyItem | null>(null);
  const [formName, setFormName] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [formCode, setFormCode] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const toSlug = (val: string) =>
    val
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/v1/admin/taxonomy", { cache: "no-store" });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error?.message || "Failed to load taxonomies");
      }
      const data = await res.json();
      setGenres(data.genres || []);
      setMoods(data.moods || []);
      setLanguages(data.languages || []);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Could not load taxonomies");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentType =
    activeTab === "genres" ? "genre" : activeTab === "moods" ? "mood" : "language";
  const currentSingularLabel =
    activeTab === "genres" ? "Genre" : activeTab === "moods" ? "Mood" : "Language";

  const openAddModal = () => {
    setEditingItem(null);
    setFormName("");
    setFormSlug("");
    setFormCode("");
    setSlugTouched(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: TaxonomyItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormSlug(item.slug);
    setFormCode(item.code || "");
    setSlugTouched(true);
    setFormError(null);
    setModalOpen(true);
  };

  const handleNameChange = (val: string) => {
    setFormName(val);
    if (!slugTouched) {
      setFormSlug(toSlug(val));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);

    try {
      const type = currentType;
      const isEdit = Boolean(editingItem);
      const res = await fetch("/api/v1/admin/taxonomy", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          ...(isEdit && editingItem ? { id: editingItem.id } : {}),
          name: formName.trim(),
          slug: formSlug.trim(),
          ...(type === "language" && formCode.trim() ? { code: formCode.trim() } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to save taxonomy item");
      }

      setFeedback(
        isEdit
          ? `Updated ${type} '${formName.trim()}'.`
          : `Created ${type} '${formName.trim()}'.`
      );
      setModalOpen(false);
      setEditingItem(null);
      setFormName("");
      setFormSlug("");
      setFormCode("");
      await loadData();
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: TaxonomyItem) => {
    const type = currentType;
    const initialConfirm = confirm(
      item.count > 0
        ? `'${item.name}' is currently assigned to ${item.count} title(s). Deleting it will remove all of those assignments. Continue?`
        : `Delete ${type} '${item.name}'?`
    );
    if (!initialConfirm) return;

    try {
      const res = await fetch(
        `/api/v1/admin/taxonomy?type=${type}&id=${encodeURIComponent(item.id)}${
          item.count > 0 ? "&confirm=true" : ""
        }`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || `Failed to delete ${type}`);
      }
      setFeedback(`Deleted ${type} '${item.name}'.`);
      await loadData();
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const rawList =
    activeTab === "genres" ? genres : activeTab === "moods" ? moods : languages;
  const term = searchQuery.trim().toLowerCase();
  const currentList = term
    ? rawList.filter(
        (item) =>
          item.name.toLowerCase().includes(term) ||
          item.slug.toLowerCase().includes(term) ||
          (item.code || "").toLowerCase().includes(term)
      )
    : rawList;

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
            <Tags className="w-6 h-6 text-accent" />
            <span>Taxonomy &amp; Discovery Labels</span>
          </h1>
          <p className="text-xs text-muted mt-1">
            Manage genre categories and mood descriptors stored in PostgreSQL and powering public filtering.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="px-3.5 py-2 rounded-ctl bg-accent text-accent-ink font-semibold text-xs flex items-center gap-2 hover:opacity-90 transition-opacity self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add {currentSingularLabel}</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-card border border-success/40 bg-success/10 text-success text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorBanner && (
        <div className="p-3 rounded-card border border-danger/40 bg-danger/10 text-danger text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("genres")}
            className={`px-4 py-2 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors ${
              activeTab === "genres"
                ? "border-accent text-accent"
                : "border-transparent text-muted hover:text-text"
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Genres ({genres.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("moods")}
            className={`px-4 py-2 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors ${
              activeTab === "moods"
                ? "border-accent text-accent"
                : "border-transparent text-muted hover:text-text"
            }`}
          >
            <Smile className="w-3.5 h-3.5" />
            <span>Moods ({moods.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("languages")}
            className={`px-4 py-2 text-xs font-semibold flex items-center gap-1.5 border-b-2 transition-colors ${
              activeTab === "languages"
                ? "border-accent text-accent"
                : "border-transparent text-muted hover:text-text"
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Languages ({languages.length})</span>
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${activeTab}...`}
            className="w-full h-8 pl-8 pr-3 rounded-ctl bg-surface border border-border text-xs text-text placeholder:text-faint focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-card border border-border bg-surface overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-border bg-surface-2/60 text-muted text-[11px] font-semibold uppercase tracking-wider">
              <th className="py-3 px-4">Name</th>
              <th className="py-3 px-4">Slug</th>
              <th className="py-3 px-4">Titles</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {loading ? (
              <tr>
                <td colSpan={4} className="py-8 text-center text-muted">
                  Loading labels...
                </td>
              </tr>
            ) : currentList.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-8 text-center text-muted">
                  No {activeTab} found in PostgreSQL. Click &ldquo;Add {currentSingularLabel}&rdquo; to create one.
                </td>
              </tr>
            ) : (
              currentList.map((item) => (
                <tr key={item.id} className="hover:bg-surface-2/30 transition-colors">
                  <td className="py-3 px-4 font-semibold text-text">{item.name}</td>
                  <td className="py-3 px-4 font-mono text-muted text-[11px]">{item.slug}</td>
                  <td className="py-3 px-4 text-muted tabular-nums">{item.count}</td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => openEditModal(item)}
                        className="p-1.5 text-muted hover:text-accent transition-colors rounded hover:bg-surface-2"
                        title={`Edit ${item.name}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(item)}
                        className="p-1.5 text-muted hover:text-danger transition-colors rounded hover:bg-surface-2"
                        title={`Delete ${item.name}`}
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

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg/80 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-dialog border border-border bg-surface p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-text">
                {editingItem ? "Edit" : "Add"} {currentSingularLabel}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-muted hover:text-text"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded-ctl border border-danger/40 bg-danger/10 text-danger text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <div>
                <label className="block text-xs font-semibold text-text mb-1">Name</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder={
                    activeTab === "genres"
                      ? "e.g., Science Fiction"
                      : activeTab === "moods"
                        ? "e.g., Atmospheric"
                        : "e.g., Hindi"
                  }
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-text mb-1">URL Slug</label>
                <input
                  type="text"
                  required
                  value={formSlug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setFormSlug(e.target.value.toLowerCase());
                  }}
                  placeholder={activeTab === "languages" ? "e.g., hindi" : "e.g., science-fiction"}
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs font-mono text-text focus:outline-none focus:border-accent"
                />
              </div>

              {activeTab === "languages" && (
                <div>
                  <label className="block text-xs font-semibold text-text mb-1">
                    ISO Code <span className="text-muted font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value.toLowerCase())}
                    placeholder="e.g., hi, en, ja"
                    className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs font-mono text-text focus:outline-none focus:border-accent"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 rounded-ctl border border-border text-xs text-muted hover:text-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded-ctl bg-accent text-accent-ink font-semibold text-xs disabled:opacity-50"
                >
                  {submitting ? "Saving..." : editingItem ? "Save Changes" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
