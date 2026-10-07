"use client";

import { useState, useEffect } from "react";
import { ShieldCheck, Cookie, Settings, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export const CONSENT_STORAGE_KEY = "wp_consent";

export function ConsentBanner() {
  const [mounted, setMounted] = useState(false);
  const [consentState, setConsentState] = useState<string | null>(null);
  const [showCustomize, setShowCustomize] = useState(false);

  // Custom options
  const [allowAnalytics, setAllowAnalytics] = useState(true);
  const [allowPersonalization, setAllowPersonalization] = useState(true);

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem(CONSENT_STORAGE_KEY);
    if (saved) {
      setConsentState(saved);
    }
  }, []);

  const saveConsent = (choice: "all" | "necessary" | "custom") => {
    const value = choice === "custom" ? (allowAnalytics ? "all" : "necessary") : choice;
    localStorage.setItem(CONSENT_STORAGE_KEY, value);
    // Set cookie for SSR / API routes
    document.cookie = `wp_consent=${value}; path=/; max-age=31536000; SameSite=Lax`;
    setConsentState(value);
  };

  if (!mounted || consentState) {
    return null;
  }

  return (
    <aside
      aria-label="Privacy and Cookie Consent"
      className="fixed bottom-0 inset-x-0 z-50 p-4 bg-surface/95 backdrop-blur-md border-t border-border shadow-2xl animate-in slide-in-from-bottom duration-300"
    >
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-3 max-w-3xl">
          <div className="w-9 h-9 rounded-full bg-accent/15 text-accent flex items-center justify-center flex-shrink-0 mt-0.5">
            <Cookie className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold text-text flex items-center gap-2">
              Privacy & Consent on WatchPilot
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-surface-2 border border-border text-emerald-400">
                Lawful & GDPR-Ready
              </span>
            </h3>
            <p className="text-xs text-muted leading-relaxed">
              We use strictly necessary storage to keep you logged in and preserve your region preferences.
              With your consent, we also capture lawful search and recommendation events to continuously improve your taste discovery.
              We never sell your data or serve third-party tracker advertisements.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
          <button
            type="button"
            onClick={() => setShowCustomize(!showCustomize)}
            className="px-3 py-2 rounded-ctl border border-border bg-surface text-text hover:bg-surface-2 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Customize</span>
          </button>

          <button
            type="button"
            onClick={() => saveConsent("necessary")}
            className="px-3.5 py-2 rounded-ctl border border-border bg-surface text-muted hover:text-text hover:bg-surface-2 text-xs font-medium"
          >
            Necessary Only
          </button>

          <button
            type="button"
            onClick={() => saveConsent("all")}
            className="px-4 py-2 rounded-ctl bg-accent text-accent-ink hover:opacity-95 text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Accept All</span>
          </button>
        </div>
      </div>

      {/* Expanded Customize Drawer */}
      {showCustomize && (
        <div className="max-w-7xl mx-auto mt-4 pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded bg-surface-2/60 border border-border flex flex-col justify-between gap-2">
            <div>
              <span className="font-semibold text-text block">Essential Cookies</span>
              <p className="text-muted text-[11px] mt-0.5">
                Authentication, session tokens, and security features. Always required.
              </p>
            </div>
            <span className="text-[11px] font-bold text-accent">Always Active</span>
          </div>

          <label className="p-3 rounded bg-surface-2/60 border border-border flex flex-col justify-between gap-2 cursor-pointer">
            <div>
              <span className="font-semibold text-text block">Telemetry & Analytics</span>
              <p className="text-muted text-[11px] mt-0.5">
                Anonymous search queries and discovery events to identify broken links and trending titles.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={allowAnalytics}
                onChange={(e) => setAllowAnalytics(e.target.checked)}
                className="accent-accent"
              />
              <span className="text-[11px] font-medium text-text">Allow Discovery Events</span>
            </div>
          </label>

          <label className="p-3 rounded bg-surface-2/60 border border-border flex flex-col justify-between gap-2 cursor-pointer">
            <div>
              <span className="font-semibold text-text block">Taste Personalization</span>
              <p className="text-muted text-[11px] mt-0.5">
                AI Taste Memory and tailored movie recommendations based on watchlist and ratings.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={allowPersonalization}
                onChange={(e) => setAllowPersonalization(e.target.checked)}
                className="accent-accent"
              />
              <span className="text-[11px] font-medium text-text">Allow AI Memory</span>
            </div>
          </label>

          <div className="sm:col-span-3 flex justify-end mt-1">
            <button
              type="button"
              onClick={() => saveConsent("custom")}
              className="px-4 py-2 rounded-ctl bg-accent text-accent-ink hover:opacity-95 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save Custom Preferences</span>
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
