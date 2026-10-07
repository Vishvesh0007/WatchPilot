"use client";

import { useState, useEffect } from "react";
import {
  User,
  Globe,
  Brain,
  Sliders,
  Download,
  Trash2,
  AlertTriangle,
  Check,
  Shield,
  Loader2,
  X,
  Bookmark,
  Star,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface TasteMemory {
  id: string;
  key: string;
  value: any;
  source: string;
  confidence: number | null;
  updatedAt: string;
}

interface UserProfile {
  id: string;
  email: string;
  displayName: string | null;
  role: string;
  region: string | null;
  preferences: Record<string, any>;
  stats: {
    watchlistCount: number;
    ratingsCount: number;
    reviewsCount: number;
    memoryCount: number;
  };
  createdAt: string;
}

const REGIONS = [
  { code: "IN", name: "India" },
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "JP", name: "Japan" },
  { code: "CA", name: "Canada" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "AU", name: "Australia" },
];

export default function ProfilePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [memories, setMemories] = useState<TasteMemory[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Editable preferences
  const [displayName, setDisplayName] = useState("");
  const [region, setRegion] = useState("IN");
  const [aiPersonalization, setAiPersonalization] = useState(true);
  const [adultsContent, setAdultsContent] = useState(false);
  const [telemetryOptIn, setTelemetryOptIn] = useState(true);

  // Deletion modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [accountDeleted, setAccountDeleted] = useState(false);

  // Clear memory modal
  const [clearMemModalOpen, setClearMemModalOpen] = useState(false);
  const [clearMemLoading, setClearMemLoading] = useState(false);

  const fetchProfileAndMemories = async () => {
    try {
      let res = await fetch("/api/v1/me/profile");
      if (res.status === 401) {
        // Fallback demo for unauthenticated local browser preview
        res = await fetch("/api/v1/me/profile?demo=true");
      }
      if (res.ok) {
        const data = await res.json();
        const p: UserProfile = data.profile;
        setProfile(p);
        setDisplayName(p.displayName || "");
        setRegion(p.region || "IN");
        setAiPersonalization(p.preferences.aiPersonalization !== false);
        setAdultsContent(p.preferences.adultsContent === true);
        setTelemetryOptIn(p.preferences.telemetryOptIn !== false);
      }

      let memRes = await fetch("/api/v1/me/memory");
      if (memRes.status === 401) {
        memRes = await fetch("/api/v1/me/memory?demo=true");
      }
      if (memRes.ok) {
        const memData = await memRes.json();
        setMemories(memData.memories || []);
      }
    } catch {
      // Handle gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfileAndMemories();
  }, []);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const res = await fetch("/api/v1/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          region,
          preferences: {
            aiPersonalization,
            adultsContent,
            telemetryOptIn,
          },
        }),
      });
      if (res.ok) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2500);
      }
    } catch {
      // error saving
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleDeleteMemory = async (memoryId: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== memoryId));
    try {
      await fetch(`/api/v1/me/memory/${encodeURIComponent(memoryId)}`, {
        method: "DELETE",
      });
    } catch {
      // Error
    }
  };

  const handleClearAllMemories = async () => {
    setClearMemLoading(true);
    try {
      await fetch("/api/v1/me/memory", { method: "DELETE" });
      setMemories([]);
      setClearMemModalOpen(false);
    } catch {
      // Error
    } finally {
      setClearMemLoading(false);
    }
  };

  const handleExportData = () => {
    window.location.href = "/api/v1/me/export";
  };

  const handleDeleteAccount = async () => {
    setDeleteLoading(true);
    try {
      const res = await fetch("/api/v1/me", { method: "DELETE" });
      if (res.ok) {
        setAccountDeleted(true);
        setTimeout(() => {
          window.location.href = "/";
        }, 2000);
      }
    } catch {
      // Error
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full max-w-4xl mx-auto px-4 py-16 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
        <span className="text-xs text-muted">Loading your taste profile...</span>
      </div>
    );
  }

  if (accountDeleted) {
    return (
      <div className="w-full max-w-md mx-auto px-4 py-20 text-center flex flex-col items-center gap-4">
        <div className="w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
          <Check className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-text">Account Permanently Deleted</h2>
        <p className="text-xs text-muted">
          Your personal data, watchlist, ratings, reviews, and taste memories have been erased.
          Redirecting to home...
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-10">
      {/* Header Profile Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 p-6 rounded-card bg-surface border border-border shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-accent/20 text-accent font-display font-bold text-2xl flex items-center justify-center border-2 border-accent/40 shadow-inner">
            {(profile?.displayName || profile?.email || "U").substring(0, 2).toUpperCase()}
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-text font-display">
                {profile?.displayName || "WatchPilot Explorer"}
              </h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface-2 border border-border text-accent uppercase">
                {profile?.role || "USER"}
              </span>
            </div>
            <p className="text-xs text-muted">{profile?.email || "demo@watchpilot.org"}</p>
          </div>
        </div>

        {/* User Activity Stats */}
        <div className="flex items-center gap-4 sm:gap-6 border-t md:border-t-0 md:border-l border-border pt-4 md:pt-0 md:pl-6 text-center">
          <div className="flex flex-col">
            <span className="text-lg font-bold text-text font-display flex items-center justify-center gap-1">
              <Bookmark className="w-3.5 h-3.5 text-accent" />
              {profile?.stats?.watchlistCount ?? 0}
            </span>
            <span className="text-[11px] text-muted">Watchlist</span>
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-bold text-text font-display flex items-center justify-center gap-1">
              <Star className="w-3.5 h-3.5 text-amber-400" />
              {profile?.stats?.ratingsCount ?? 0}
            </span>
            <span className="text-[11px] text-muted">Ratings</span>
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-bold text-text font-display flex items-center justify-center gap-1">
              <MessageSquare className="w-3.5 h-3.5 text-accent" />
              {profile?.stats?.reviewsCount ?? 0}
            </span>
            <span className="text-[11px] text-muted">Reviews</span>
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-bold text-text font-display flex items-center justify-center gap-1">
              <Brain className="w-3.5 h-3.5 text-accent" />
              {memories.length}
            </span>
            <span className="text-[11px] text-muted">Memories</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Preferences & Settings Form */}
        <div className="lg:col-span-2 flex flex-col gap-8">
          <form
            onSubmit={handleSavePreferences}
            className="p-6 rounded-card bg-surface border border-border flex flex-col gap-6"
          >
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-accent" />
                <h2 className="text-base font-bold text-text">Taste & Stream Preferences</h2>
              </div>
              {saveSuccess && (
                <span className="text-xs text-emerald-400 font-semibold inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
            </div>

            {/* Display Name */}
            <div>
              <label className="block text-xs font-semibold text-text mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={50}
                className="w-full p-2.5 rounded-ctl bg-surface-2 border border-border text-sm text-text focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            {/* Default Streaming Region */}
            <div>
              <label className="block text-xs font-semibold text-text mb-1.5 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-muted" />
                <span>Primary Streaming Region</span>
              </label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full p-2.5 rounded-ctl bg-surface-2 border border-border text-sm text-text focus:outline-none focus:ring-1 focus:ring-accent cursor-pointer"
              >
                {REGIONS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name} ({r.code})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-muted mt-1">
                Availability links, pricing currency, and catalogs will default to this country.
              </p>
            </div>

            {/* Feature Toggles */}
            <div className="space-y-4 pt-2 border-t border-border">
              {/* AI Personalization */}
              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <span className="text-xs font-semibold text-text block">
                    AI Taste Personalization
                  </span>
                  <p className="text-[11px] text-muted mt-0.5">
                    Tailor movie & anime discovery using your saved ratings, genres, and pacing preferences.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={aiPersonalization}
                  onChange={(e) => setAiPersonalization(e.target.checked)}
                  className="w-4 h-4 mt-1 accent-accent"
                />
              </label>

              {/* Adult Content */}
              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <span className="text-xs font-semibold text-text block">
                    Adult / Explicit Content Filter
                  </span>
                  <p className="text-[11px] text-muted mt-0.5">
                    Allow mature titles and explicit content tags in catalog searches.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={adultsContent}
                  onChange={(e) => setAdultsContent(e.target.checked)}
                  className="w-4 h-4 mt-1 accent-accent"
                />
              </label>

              {/* Telemetry */}
              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <span className="text-xs font-semibold text-text block">
                    Discovery Events & Analytics
                  </span>
                  <p className="text-[11px] text-muted mt-0.5">
                    Help WatchPilot index trending titles by sending lawful search events.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={telemetryOptIn}
                  onChange={(e) => setTelemetryOptIn(e.target.checked)}
                  className="w-4 h-4 mt-1 accent-accent"
                />
              </label>
            </div>

            <div className="flex justify-end pt-3">
              <button
                type="submit"
                disabled={savingPrefs}
                className="px-5 py-2.5 rounded-ctl bg-accent text-accent-ink hover:opacity-95 text-xs font-semibold inline-flex items-center gap-2 shadow-sm"
              >
                {savingPrefs && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Preferences</span>
              </button>
            </div>
          </form>

          {/* AI Memory Manager */}
          <div className="p-6 rounded-card bg-surface border border-border flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <Brain className="w-5 h-5 text-accent" />
                <h2 className="text-base font-bold text-text">AI Taste Memory</h2>
              </div>
              {memories.length > 0 && (
                <button
                  type="button"
                  onClick={() => setClearMemModalOpen(true)}
                  className="text-xs text-red-400 hover:text-red-300 font-medium inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </button>
              )}
            </div>

            <p className="text-xs text-muted leading-relaxed">
              These taste attributes were inferred or learned to personalize your recommendations.
              You have full control to inspect and delete any memory item at any time.
            </p>

            {memories.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted border border-dashed border-border rounded-ctl">
                No active taste memories. AI will learn your preferences as you rate and discover titles.
              </div>
            ) : (
              <div className="space-y-2">
                {memories.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-ctl bg-surface-2/60 border border-border flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-text capitalize">
                          {m.key.replace(/_/g, " ")}:
                        </span>
                        <span className="text-accent font-medium">
                          {typeof m.value === "object" ? JSON.stringify(m.value) : String(m.value)}
                        </span>
                      </div>
                      <span className="text-[10px] text-muted">
                        Source: {m.source} {m.confidence ? `· ${(m.confidence * 100).toFixed(0)}% confidence` : ""}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteMemory(m.id)}
                      className="p-1 rounded text-muted hover:text-red-400 hover:bg-surface transition-colors"
                      title="Delete this memory"
                      aria-label="Delete memory"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right 1 Col: Data Sovereignty & Danger Zone */}
        <div className="flex flex-col gap-6">
          {/* Data Portability Box */}
          <div className="p-6 rounded-card bg-surface border border-border flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-3 border-b border-border">
              <Download className="w-5 h-5 text-accent" />
              <h2 className="text-base font-bold text-text">Data Portability</h2>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Export a complete, machine-readable JSON archive of your personal watchlist, ratings,
              reviews, and taste memories under GDPR Art. 20 & CCPA.
            </p>
            <button
              type="button"
              onClick={handleExportData}
              className="w-full py-2.5 px-4 rounded-ctl border border-border bg-surface-2 hover:bg-surface-3 text-text text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              <Download className="w-4 h-4 text-accent" />
              <span>Export Personal Data (JSON)</span>
            </button>
          </div>

          {/* Account Security & Privacy Statement */}
          <div className="p-6 rounded-card bg-surface border border-border flex flex-col gap-3 text-xs text-muted">
            <div className="flex items-center gap-2 text-text font-bold pb-2 border-b border-border">
              <Shield className="w-4 h-4 text-emerald-400" />
              <span>Lawful & Safe Platform</span>
            </div>
            <p>
              WatchPilot never hosts, scrapes, or indexes unauthorized streams or torrents.
              Your account details and preferences are protected with modern security standards.
            </p>
          </div>

          {/* Danger Zone */}
          <div className="p-6 rounded-card bg-surface border border-red-500/30 flex flex-col gap-4">
            <div className="flex items-center gap-2 text-red-400 font-bold pb-2 border-b border-red-500/20">
              <AlertTriangle className="w-4 h-4" />
              <span>Danger Zone</span>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Permanently erase your account, watchlist, ratings, reviews, and memories.
              This action is immediate and non-reversible.
            </p>
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="w-full py-2.5 px-4 rounded-ctl border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Account</span>
            </button>
          </div>
        </div>
      </div>

      {/* Clear Memories Dialog */}
      {clearMemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg/80 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-dialog border border-border bg-surface p-6 flex flex-col gap-4 shadow-2xl text-text">
            <h3 className="font-display font-semibold text-base">Clear AI Memories?</h3>
            <p className="text-xs text-muted">
              This will erase all AI taste memories learned from your interactions.
              Your watchlist and explicit ratings will remain intact.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setClearMemModalOpen(false)}
                className="px-3.5 py-2 rounded-ctl border border-border bg-surface hover:bg-surface-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearAllMemories}
                disabled={clearMemLoading}
                className="px-4 py-2 rounded-ctl bg-red-500 text-white hover:bg-red-600 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {clearMemLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Clear All Memories</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Account Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg/85 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-dialog border border-red-500/40 bg-surface p-6 flex flex-col gap-4 shadow-2xl text-text">
            <div className="flex items-center gap-2.5 text-red-400">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-display font-bold text-base">Delete Account Permanently?</h3>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Are you sure you want to permanently delete your WatchPilot account?
              All your saved watchlist items, 1-5 ratings, written reviews, and AI taste memories
              will be permanently purged from our database immediately.
            </p>
            <div className="p-3 rounded bg-red-500/10 border border-red-500/20 text-red-400 text-xs font-semibold">
              Warning: This action cannot be undone.
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                disabled={deleteLoading}
                className="px-3.5 py-2 rounded-ctl border border-border bg-surface hover:bg-surface-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleteLoading}
                className="px-4 py-2 rounded-ctl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-2 shadow-sm"
              >
                {deleteLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Yes, Delete Everything</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
