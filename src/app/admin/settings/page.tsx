"use client";

import { useState, useEffect } from "react";
import {
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  Coins,
  History,
  ToggleLeft,
  ToggleRight,
  Info,
} from "lucide-react";

export default function AdminSettingsPage() {
  const [aiEnabled, setAiEnabled] = useState<boolean>(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    async function loadSettings() {
      try {
        const res = await fetch("/api/v1/admin/settings");
        if (res.ok) {
          const data = await res.json();
          if (data.settings && typeof data.settings.ai_finder_enabled !== "undefined") {
            setAiEnabled(data.settings.ai_finder_enabled === true || data.settings.ai_finder_enabled === "true");
          }
        }
      } catch {
        setErrorBanner("Could not load current settings. Using defaults.");
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);

  const handleToggleAi = async () => {
    setSaving(true);
    setErrorBanner(null);
    setSuccessBanner(null);

    const nextValue = !aiEnabled;

    try {
      const res = await fetch("/api/v1/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "ai_finder_enabled",
          value: nextValue,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error?.message || `Failed to update setting (${res.status})`);
      }

      setAiEnabled(nextValue);
      setSuccessBanner(
        `AI Finder has been ${nextValue ? "enabled" : "disabled"}. Changes are audit-logged.`
      );
    } catch (err: any) {
      setErrorBanner(err?.message || "An error occurred while updating the setting.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Title Bar */}
      <div>
        <h1 className="text-2xl font-display font-bold text-text">Site Settings & Controls</h1>
        <p className="text-sm text-muted mt-1">
          Manage system-level switches, feature flags, discovery engines, and behavioral policies.
        </p>
      </div>

      {/* Notifications */}
      {successBanner && (
        <div className="p-4 rounded-card bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{successBanner}</span>
        </div>
      )}

      {errorBanner && (
        <div className="p-4 rounded-card bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* AI Discovery & Recommendations Card */}
      <div className="rounded-card border border-border bg-surface p-6 flex flex-col gap-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-ctl bg-accent/15 text-accent border border-accent/25 mt-0.5">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-text">AI Recommendation Finder</h2>
                <span
                  className={`px-2 py-0.5 rounded-chip text-[11px] font-semibold uppercase tracking-wider ${
                    aiEnabled
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                      : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                  }`}
                >
                  {aiEnabled ? "Active" : "Disabled (Rules-Based Only)"}
                </span>
              </div>
              <p className="text-xs text-muted mt-1">
                Controls whether users can query the LLM structured intent pipeline from the Decision Strip and Search bar.
              </p>
            </div>
          </div>

          <button
            type="button"
            id="admin-toggle-ai-btn"
            onClick={handleToggleAi}
            disabled={loading || saving}
            className={`px-4 py-2 rounded-ctl font-semibold text-xs inline-flex items-center gap-2 transition-all shadow-sm ${
              aiEnabled
                ? "bg-accent text-accent-ink hover:opacity-90"
                : "bg-surface-2 text-text border border-border hover:bg-surface-3"
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {aiEnabled ? (
              <>
                <ToggleRight className="w-4 h-4" />
                <span>Turn AI Finder OFF</span>
              </>
            ) : (
              <>
                <ToggleLeft className="w-4 h-4" />
                <span>Turn AI Finder ON</span>
              </>
            )}
          </button>
        </div>

        {/* Technical Explanations */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-card bg-surface-2 border border-border flex flex-col gap-2">
            <div className="flex items-center gap-2 font-semibold text-text">
              <Clock className="w-4 h-4 text-accent" />
              <span>Fallback & Reliability Behavior</span>
            </div>
            <p className="text-muted leading-relaxed">
              When this switch is <strong>OFF</strong>, or if the LLM provider experiences timeouts or schema errors, WatchPilot seamlessly falls back to the local keyword and rules-based matching engine. No visitor ever sees a broken recommendation screen.
            </p>
          </div>

          <div className="p-4 rounded-card bg-surface-2 border border-border flex flex-col gap-2">
            <div className="flex items-center gap-2 font-semibold text-text">
              <Coins className="w-4 h-4 text-emerald-400" />
              <span>Cost & Rate Limiting Guards</span>
            </div>
            <p className="text-muted leading-relaxed">
              Each user/session is rate-limited to <strong>10 AI queries/hour</strong> with automatic request token caps. Responses are grounded strictly in catalog entries with freshness validation on watch provider links.
            </p>
          </div>
        </div>

        {/* Security & Audit notice */}
        <div className="flex items-start gap-2.5 p-3 rounded-card bg-surface-3/50 border border-border/70 text-[11px] text-muted">
          <ShieldCheck className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
          <span>
            <strong>RBAC & Audit Policy:</strong> All modifications to site settings are recorded with your administrator identity in the audit trail. Unauthorized modifications are rejected with 403 Forbidden.
          </span>
        </div>
      </div>
    </div>
  );
}
