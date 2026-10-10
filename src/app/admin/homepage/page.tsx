"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  FolderKanban,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Save,
  Plus,
  ExternalLink,
  CheckCircle2,
  Trash2,
  Sparkles,
  Layers,
} from "lucide-react";

interface HomeSection {
  id: string;
  type: string;
  title: string | null;
  position: number;
  visible: boolean;
  rule?: any;
}

export default function AdminHomepageBuilderPage() {
  const [sections, setSections] = useState<HomeSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadSections() {
      try {
        const res = await fetch("/api/v1/admin/home-sections");
        if (res.ok) {
          const data = await res.json();
          setSections(data.sections || []);
        }
      } finally {
        setLoading(false);
      }
    }
    loadSections();
  }, []);

  const moveSection = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sections.length) return;

    const updated = [...sections];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, moved);

    // Re-index positions
    const reindexed = updated.map((s, idx) => ({ ...s, position: idx }));
    setSections(reindexed);
  };

  const toggleVisibility = (index: number) => {
    setSections((prev) =>
      prev.map((s, idx) => (idx === index ? { ...s, visible: !s.visible } : s))
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/v1/admin/home-sections", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sections }),
      });
      if (res.ok) {
        setSuccessMsg("Homepage layout published successfully!");
        setTimeout(() => setSuccessMsg(null), 3000);
      }
    } finally {
      setSaving(false);
    }
  };

  const addCustomRail = () => {
    const newId = `sec-custom-${Date.now()}`;
    const newSection: HomeSection = {
      id: newId,
      type: "GENRE_RAIL",
      title: "Featured Curated Collection",
      position: sections.length,
      visible: true,
      rule: { genre: "animation" },
    };
    setSections([...sections, newSection]);
  };

  const removeSection = (id: string) => {
    setSections(sections.filter((s) => s.id !== id).map((s, idx) => ({ ...s, position: idx })));
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-text flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-accent" />
            <span>Homepage Section Builder</span>
          </h1>
          <p className="text-xs text-muted mt-1">
            Reorder, toggle, and configure homepage discovery rails and AI recommendation placements.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/"
            target="_blank"
            className="px-3 py-1.5 rounded-ctl bg-surface-2 border border-border text-xs text-text hover:bg-surface flex items-center gap-1.5 transition-colors"
          >
            <span>Live Preview</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-1.5 rounded-ctl bg-accent text-accent-contrast font-medium text-xs flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? "Saving..." : "Save & Publish"}</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Sections List */}
      <div className="flex flex-col gap-3">
        {loading ? (
          <div className="p-8 text-center text-xs text-muted">Loading layout...</div>
        ) : (
          sections.map((sec, idx) => (
            <div
              key={sec.id}
              className={`p-4 rounded-card border transition-all flex items-center justify-between gap-4 ${
                sec.visible
                  ? "bg-surface border-border"
                  : "bg-surface/40 border-border/40 opacity-60"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded bg-surface-2 flex items-center justify-center text-xs font-mono font-bold text-muted">
                  {idx + 1}
                </span>

                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-text text-xs">
                      {sec.title || "Untitled Section"}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-surface-2 text-faint border border-border">
                      {sec.type}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted">
                    {sec.visible ? "Visible to public visitors" : "Hidden from homepage"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {/* Move buttons */}
                <button
                  onClick={() => moveSection(idx, "up")}
                  disabled={idx === 0}
                  className="p-1.5 rounded bg-surface-2 text-muted hover:text-text disabled:opacity-30"
                  title="Move Up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => moveSection(idx, "down")}
                  disabled={idx === sections.length - 1}
                  className="p-1.5 rounded bg-surface-2 text-muted hover:text-text disabled:opacity-30"
                  title="Move Down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>

                {/* Visibility button */}
                <button
                  onClick={() => toggleVisibility(idx)}
                  className={`p-1.5 rounded transition-colors ${
                    sec.visible
                      ? "text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20"
                      : "text-muted bg-surface-2 hover:text-text"
                  }`}
                  title={sec.visible ? "Hide from homepage" : "Show on homepage"}
                >
                  {sec.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>

                {sec.id.startsWith("sec-custom") && (
                  <button
                    onClick={() => removeSection(sec.id)}
                    className="p-1.5 rounded text-destructive/70 hover:text-destructive hover:bg-destructive/10"
                    title="Remove custom rail"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="pt-2">
        <button
          onClick={addCustomRail}
          className="px-3.5 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text hover:bg-surface hover:border-accent/40 font-medium flex items-center gap-2 transition-colors"
        >
          <Plus className="w-4 h-4 text-accent" />
          <span>Add Custom Rail</span>
        </button>
      </div>
    </div>
  );
}
