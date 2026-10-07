"use client";

import { useState } from "react";
import Link from "next/link";
import { PlusCircle, AlertCircle, CheckCircle2, ShieldCheck, Film, Sparkles, Loader2, ArrowLeft } from "lucide-react";
import { containsUrl } from "@/lib/sanitizer";
import { cn } from "@/lib/utils";

export default function SuggestTitlePage() {
  const [title, setTitle] = useState("");
  const [year, setYear] = useState<string>("");
  const [type, setType] = useState("MOVIE");
  const [reason, setReason] = useState("");
  const [submitterEmail, setSubmitterEmail] = useState("");

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Live URL checks
  const titleHasUrl = containsUrl(title);
  const reasonHasUrl = containsUrl(reason);
  const hasUrlViolation = titleHasUrl || reasonHasUrl;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasUrlViolation) return;

    if (title.trim().length < 2) {
      setErrorMessage("Title must be at least 2 characters.");
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/v1/suggestions/title", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          year: year ? parseInt(year, 10) : undefined,
          type,
          reason: reason.trim() || undefined,
          submitterEmail: submitterEmail.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to submit title suggestion.");
      }

      setSuccess(true);
      setTitle("");
      setYear("");
      setReason("");
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to submit title suggestion.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-12 flex flex-col gap-8">
      {/* Breadcrumb / Back Link */}
      <div>
        <Link
          href="/"
          className="text-xs text-muted hover:text-text inline-flex items-center gap-1.5 transition-colors mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Catalog</span>
        </Link>

        <div className="flex items-center gap-3 text-accent mb-2">
          <div className="w-9 h-9 rounded-ctl bg-accent/15 flex items-center justify-center">
            <PlusCircle className="w-5 h-5" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-text tracking-tight">
            Suggest a Missing Title
          </h1>
        </div>
        <p className="text-sm text-muted">
          Notice a lawful movie, anime film, or series missing from WatchPilot?
          Submit a suggestion for our catalog editorial team to verify and index.
        </p>
      </div>

      {success ? (
        <div className="p-8 rounded-card bg-surface border border-border flex flex-col items-center justify-center text-center gap-4 animate-in fade-in">
          <div className="w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center shadow-inner">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="flex flex-col gap-1.5">
            <h2 className="text-xl font-bold text-text">Suggestion Received!</h2>
            <p className="text-xs text-muted max-w-md leading-relaxed">
              Thank you for contributing to our community catalog. Our team verifies official metadata
              and legitimate streaming availability before publishing to the platform.
            </p>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setSuccess(false)}
              className="px-4 py-2 rounded-ctl border border-border bg-surface-2 text-text text-xs font-semibold hover:bg-surface-3 transition-colors"
            >
              Suggest Another Title
            </button>
            <Link
              href="/"
              className="px-4 py-2 rounded-ctl bg-accent text-accent-ink text-xs font-semibold hover:opacity-95 transition-opacity"
            >
              Return to Catalog
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="p-6 sm:p-8 rounded-card bg-surface border border-border flex flex-col gap-6 shadow-sm"
        >
          {/* Policy Banner */}
          <div className="flex items-start gap-2.5 p-3 rounded-ctl bg-surface-2/80 border border-border text-xs text-muted">
            <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              WatchPilot only catalogs verified legal releases. Do not paste direct file links,
              streaming player links, or external URLs. Suggestions containing links will be rejected.
            </p>
          </div>

          {/* Title Input */}
          <div>
            <label className="block text-xs font-semibold text-text mb-1.5">
              Title Name <span className="text-accent">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Suzume, Princess Mononoke, Dune: Part Two"
              maxLength={200}
              className={cn(
                "w-full p-3 rounded-ctl bg-surface-2 border text-sm text-text placeholder:text-faint focus:outline-none focus:ring-1",
                titleHasUrl
                  ? "border-red-500 focus:ring-red-500"
                  : "border-border focus:ring-accent"
              )}
            />
          </div>

          {/* Year & Type Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-text mb-1.5">
                Release Year (Optional)
              </label>
              <input
                type="number"
                min="1888"
                max="2100"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="e.g. 2024"
                className="w-full p-2.5 rounded-ctl bg-surface-2 border border-border text-sm text-text placeholder:text-faint focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-text mb-1.5">
                Format / Media Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full p-2.5 rounded-ctl bg-surface-2 border border-border text-sm text-text focus:outline-none focus:ring-1 focus:ring-accent cursor-pointer"
              >
                <option value="MOVIE">Movie</option>
                <option value="ANIME_MOVIE">Anime Movie</option>
                <option value="ANIME_SERIES">Anime Series</option>
                <option value="TV_SERIES">TV Series</option>
                <option value="TV_SHOW">TV Show</option>
                <option value="SPECIAL">Special</option>
              </select>
            </div>
          </div>

          {/* Reason / Notes */}
          <div>
            <label className="block text-xs font-semibold text-text mb-1.5">
              Why should this be added? (Optional, text only)
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Beloved classic anime film, recently announced legal streaming release on Crunchyroll..."
              rows={3}
              maxLength={1000}
              className={cn(
                "w-full p-3 rounded-ctl bg-surface-2 border text-sm text-text placeholder:text-faint focus:outline-none focus:ring-1",
                reasonHasUrl
                  ? "border-red-500 focus:ring-red-500"
                  : "border-border focus:ring-accent"
              )}
            />
          </div>

          {/* Submitter Email */}
          <div>
            <label className="block text-xs font-semibold text-text mb-1.5">
              Your Email (Optional, to notify you when added)
            </label>
            <input
              type="email"
              value={submitterEmail}
              onChange={(e) => setSubmitterEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full p-2.5 rounded-ctl bg-surface-2 border border-border text-sm text-text placeholder:text-faint focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>

          {/* URL Violation Warning */}
          {hasUrlViolation && (
            <div
              role="alert"
              className="flex items-center gap-2 p-3 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>
                External links, URLs, and website addresses are strictly prohibited.
                Please remove any links to submit your suggestion.
              </span>
            </div>
          )}

          {/* Submission Error */}
          {errorMessage && (
            <div
              role="alert"
              className="flex items-center gap-2 p-3 rounded bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex justify-end pt-2 border-t border-border">
            <button
              type="submit"
              disabled={loading || hasUrlViolation || title.trim().length < 2}
              className="px-6 py-2.5 rounded-ctl bg-accent text-accent-ink hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-xs inline-flex items-center gap-2 shadow-sm transition-all"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <PlusCircle className="w-4 h-4" />
              )}
              <span>Submit Suggestion</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
