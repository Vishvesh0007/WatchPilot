"use client";

import { useState, useEffect } from "react";
import {
  Tags,
  Plus,
  Trash2,
  CheckCircle2,
  X,
  Smile,
  Compass,
} from "lucide-react";

interface TaxonomyItem {
  id: string;
  name: string;
  slug: string;
}

export default function AdminTaxonomyPage() {
  const [activeTab, setActiveTab] = useState<"genres" | "moods">("genres");
  const [genres, setGenres] = useState<TaxonomyItem[]>([]);
  const [moods, setMoods] = useState<TaxonomyItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Form states
  const [modalOpen, setModalOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/admin/taxonomy");
      if (res.ok) {
        const data = await res.json();
        setGenres(data.genres || []);
        setMoods(data.moods || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleNameChange = (val: string) => {
    setFormName(val);
    setFormSlug(
      val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const type = activeTab === "genres" ? "genre" : "mood";
      const res = await fetch("/api/v1/admin/taxonomy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, name: formName.trim(), slug: formSlug.trim() }),
      });
      if (res.ok) {
        setFeedback(`Created ${type} '${formName}'.`);
        setModalOpen(false);
        setFormName("");
        setFormSlug("");
        loadData();
        setTimeout(() => setFeedback(null), 3000);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    const type = activeTab === "genres" ? "genre" : "mood";
    if (!confirm(`Delete this ${type}?`)) return;
    try {
      const res = await fetch(`/api/v1/admin/taxonomy?type=${type}&id=${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        if (type === "genre") setGenres(genres.filter((g) => g.id !== id));
        else setMoods(moods.filter((m) => m.id !== id));
        setFeedback(`Deleted ${type}.`);
        setTimeout(() => setFeedback(null), 3000);
      }
    } catch {
      //
    }
  };

  const currentList = activeTab === "genres" ? genres : moods;

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
            <Tags className="w-6 h-6 text-accent" />
            <span>Taxonomy & Discovery Labels</span>
          </h1>
          <p className="text-xs text-muted mt-1">
            Manage genre categories and mood descriptors powering the Decision Strip and search filters.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="px-3.5 py-2 rounded-ctl bg-accent text-accent-contrast font-medium text-xs flex items-center gap-2 hover:opacity-90 transition-opacity self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add {activeTab === "genres" ? "Genre" : "Mood"}</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-border">
        <button
          onClick={() => setActiveTab("genres")}
          className={`px-4 py-2 text-xs font-semibold border-b-2 flex items-center gap-2 transition-colors ${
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
          className={`px-4 py-2 text-xs font-semibold border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === "moods"
              ? "border-accent text-accent"
              : "border-transparent text-muted hover:text-text"
          }`}
        >
          <Smile className="w-3.5 h-3.5" />
          <span>Moods ({moods.length})</span>
        </button>
      </div>

      {/* Table */}
      <div className="rounded-card border border-border bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-2 text-faint font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Slug</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-muted">Loading taxonomy...</td>
                </tr>
              ) : currentList.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-muted">No items in this taxonomy.</td>
                </tr>
              ) : (
                currentList.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-2/40 transition-colors">
                    <td className="py-3 px-4 font-semibold text-text">{item.name}</td>
                    <td className="py-3 px-4 font-mono text-muted text-[11px]">{item.slug}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="p-1 rounded text-destructive/70 hover:text-destructive hover:bg-destructive/10 transition-colors"
                        title="Delete taxonomy label"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-surface border border-border rounded-card p-6 max-w-sm w-full shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-semibold text-sm text-text">
                Add New {activeTab === "genres" ? "Genre" : "Mood"}
              </h2>
              <button onClick={() => setModalOpen(false)} className="text-muted hover:text-text">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="flex flex-col gap-3">
              <div>
                <label className="text-[11px] font-semibold text-text uppercase tracking-wider block mb-1">
                  Name
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Cyberpunk"
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-text uppercase tracking-wider block mb-1">
                  URL Slug
                </label>
                <input
                  type="text"
                  value={formSlug}
                  onChange={(e) => setFormSlug(e.target.value)}
                  placeholder="e.g. cyberpunk"
                  className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent font-mono"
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
                  {submitting ? "Saving..." : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
