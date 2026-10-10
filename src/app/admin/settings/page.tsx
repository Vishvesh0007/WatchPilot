"use client";

import { useState, useEffect } from "react";
import {
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  Coins,
  Settings,
  ToggleLeft,
  ToggleRight,
  Globe,
  Mail,
  Megaphone,
  Sliders,
  Save,
} from "lucide-react";

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Settings states
  const [aiEnabled, setAiEnabled] = useState(true);
  const [defaultRegion, setDefaultRegion] = useState("IN");
  const [brandName, setBrandName] = useState("WatchPilot");
  const [takedownEmail, setTakedownEmail] = useState("takedown@watchpilot.example");
  const [announcementEnabled, setAnnouncementEnabled] = useState(false);
  const [announcementText, setAnnouncementText] = useState("");
  const [defaultDensity, setDefaultDensity] = useState("comfortable");

  useEffect(() => {
    async function loadSettings() {
      try {
        const res = await fetch("/api/v1/admin/settings");
        if (res.ok) {
          const data = await res.json();
          const s = data.settings || {};
          if (typeof s.ai_finder_enabled !== "undefined") setAiEnabled(Boolean(s.ai_finder_enabled));
          if (s.default_region) setDefaultRegion(s.default_region);
          if (s.brand_name) setBrandName(s.brand_name);
          if (s.takedown_email) setTakedownEmail(s.takedown_email);
          if (typeof s.announcement_bar_enabled !== "undefined") setAnnouncementEnabled(Boolean(s.announcement_bar_enabled));
          if (s.announcement_bar_text) setAnnouncementText(s.announcement_bar_text);
          if (s.default_density) setDefaultDensity(s.default_density);
        }
      } catch {
        setErrorBanner("Could not load current settings. Using defaults.");
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);

  const saveSetting = async (key: string, value: any, label: string) => {
    setSaving(true);
    setErrorBanner(null);
    setSuccessBanner(null);

    try {
      const res = await fetch("/api/v1/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error?.message || `Failed to update setting (${res.status})`);
      }

      setSuccessBanner(`${label} saved successfully. Action audit-logged.`);
      setTimeout(() => setSuccessBanner(null), 3500);
    } catch (err: any) {
      setErrorBanner(err?.message || "An error occurred while updating the setting.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Title Bar */}
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-display font-bold text-text flex items-center gap-2">
          <Settings className="w-6 h-6 text-accent" />
          <span>Site Settings & Governance Controls</span>
        </h1>
        <p className="text-xs text-muted mt-1">
          Manage system-level configurations, statutory contact channels, regional defaults, and feature flags. (Admin role required)
        </p>
      </div>

      {/* Notifications */}
      {successBanner && (
        <div className="p-3 rounded-card bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{successBanner}</span>
        </div>
      )}

      {errorBanner && (
        <div className="p-3 rounded-card bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Feature Flags Card */}
      <div className="rounded-card border border-border bg-surface p-5 flex flex-col gap-4">
        <h2 className="text-sm font-bold text-text flex items-center gap-2 border-b border-border pb-3">
          <Sliders className="w-4 h-4 text-accent" />
          <span>Feature Flags & Discovery Engines</span>
        </h2>

        {/* AI Finder Toggle */}
        <div className="flex items-center justify-between py-2">
          <div>
            <div className="text-xs font-semibold text-text flex items-center gap-2">
              <span>AI Recommendation Finder</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                aiEnabled ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-400"
              }`}>
                {aiEnabled ? "Active" : "Disabled (Rules Fallback)"}
              </span>
            </div>
            <p className="text-[11px] text-muted">
              Enables free-text LLM structured intent extraction on Decision Strip.
            </p>
          </div>
          <button
            type="button"
            id="admin-toggle-ai-btn"
            onClick={() => {
              const next = !aiEnabled;
              setAiEnabled(next);
              saveSetting("ai_finder_enabled", next, "AI Finder switch");
            }}
            disabled={saving}
            className="p-1 text-accent hover:opacity-80"
          >
            {aiEnabled ? <ToggleRight className="w-8 h-8" /> : <ToggleLeft className="w-8 h-8 text-muted" />}
          </button>
        </div>

        {/* Default Density */}
        <div className="flex items-center justify-between py-2 border-t border-border/50">
          <div>
            <div className="text-xs font-semibold text-text">Default Grid Density</div>
            <p className="text-[11px] text-muted">Initial catalog layout spacing for first-time visitors.</p>
          </div>
          <select
            value={defaultDensity}
            onChange={(e) => {
              setDefaultDensity(e.target.value);
              saveSetting("default_density", e.target.value, "Default Density");
            }}
            className="px-2.5 py-1.5 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
          >
            <option value="comfortable">Comfortable (Spacious)</option>
            <option value="compact">Compact (High Density)</option>
          </select>
        </div>
      </div>

      {/* Regional & Contact Settings */}
      <div className="rounded-card border border-border bg-surface p-5 flex flex-col gap-4">
        <h2 className="text-sm font-bold text-text flex items-center gap-2 border-b border-border pb-3">
          <Globe className="w-4 h-4 text-accent" />
          <span>Regional Defaults & Statutory Contacts</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-[11px] font-semibold text-text block mb-1">
              Default Streaming Region
            </label>
            <div className="flex gap-2">
              <select
                value={defaultRegion}
                onChange={(e) => setDefaultRegion(e.target.value)}
                className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
              >
                <option value="IN">India (IN)</option>
                <option value="US">United States (US)</option>
                <option value="GB">United Kingdom (GB)</option>
                <option value="JP">Japan (JP)</option>
                <option value="CA">Canada (CA)</option>
                <option value="AU">Australia (AU)</option>
              </select>
              <button
                onClick={() => saveSetting("default_region", defaultRegion, "Default Region")}
                className="px-3 py-1.5 rounded-ctl bg-surface-2 border border-border text-xs text-text hover:bg-surface"
              >
                Save
              </button>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-text block mb-1">
              Content Takedown Contact Email
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                value={takedownEmail}
                onChange={(e) => setTakedownEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
              />
              <button
                onClick={() => saveSetting("takedown_email", takedownEmail, "Takedown Email")}
                className="px-3 py-1.5 rounded-ctl bg-surface-2 border border-border text-xs text-text hover:bg-surface"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Global Announcement Bar */}
      <div className="rounded-card border border-border bg-surface p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="text-sm font-bold text-text flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-accent" />
            <span>Top Announcement Bar</span>
          </h2>
          <button
            type="button"
            onClick={() => {
              const next = !announcementEnabled;
              setAnnouncementEnabled(next);
              saveSetting("announcement_bar_enabled", next, "Announcement Bar toggle");
            }}
            className="p-1 text-accent"
          >
            {announcementEnabled ? <ToggleRight className="w-7 h-7" /> : <ToggleLeft className="w-7 h-7 text-muted" />}
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-[11px] font-semibold text-text">Announcement Message</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder="e.g. Scheduled maintenance tonight at 02:00 UTC."
              className="w-full px-3 py-2 rounded-ctl bg-surface-2 border border-border text-xs text-text focus:outline-none focus:border-accent"
            />
            <button
              onClick={() => saveSetting("announcement_bar_text", announcementText, "Announcement Text")}
              className="px-4 py-1.5 rounded-ctl bg-accent text-accent-contrast font-medium text-xs hover:opacity-90 flex-shrink-0"
            >
              Update
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
