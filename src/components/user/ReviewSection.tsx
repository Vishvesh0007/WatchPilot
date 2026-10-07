"use client";

import { useState, useEffect } from "react";
import { MessageSquare, AlertCircle, Send, Flag, CheckCircle2, ShieldCheck, Loader2 } from "lucide-react";
import { containsUrl } from "@/lib/sanitizer";
import { ReportModal } from "./ReportModal";
import { cn } from "@/lib/utils";

interface Review {
  id: string;
  userId: string;
  body: string;
  status: "PUBLISHED" | "PENDING" | "REMOVED";
  createdAt: string;
  user?: {
    id: string;
    displayName: string | null;
  };
}

interface ReviewSectionProps {
  mediaId: string;
  mediaTitle: string;
}

export function ReviewSection({ mediaId, mediaTitle }: ReviewSectionProps) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [newReviewText, setNewReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Reporting state
  const [reportingReview, setReportingReview] = useState<Review | null>(null);

  // Live URL detection
  const hasUrlError = containsUrl(newReviewText);

  const fetchReviews = async () => {
    try {
      const res = await fetch(`/api/v1/media/${encodeURIComponent(mediaId)}/reviews`);
      if (res.ok) {
        const data = await res.json();
        setReviews(data.reviews || []);
      }
    } catch {
      // Fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    async function load() {
      try {
        const res = await fetch(`/api/v1/media/${encodeURIComponent(mediaId)}/reviews`);
        if (res.ok && isMounted) {
          const data = await res.json();
          setReviews(data.reviews || []);
        }
      } catch {
        // Fallback
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, [mediaId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasUrlError) return;

    if (newReviewText.trim().length < 5) {
      setSubmitError("Review must be at least 5 characters.");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/v1/me/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaId,
          body: newReviewText.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to post review. Sign in may be required.");
      }

      setSubmitSuccess(true);
      setNewReviewText("");
      // Refresh list
      fetchReviews();
      setTimeout(() => setSubmitSuccess(false), 3000);
    } catch (err: any) {
      setSubmitError(err.message || "Failed to post review.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="w-full flex flex-col gap-6 p-6 rounded-card bg-surface border border-border">
      {/* Section Header */}
      <div className="flex items-center justify-between pb-4 border-b border-border">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="w-5 h-5 text-accent" />
          <h2 className="text-lg font-bold text-text">Community Reviews</h2>
          <span className="text-xs px-2 py-0.5 rounded-full bg-surface-2 border border-border text-muted font-medium">
            {reviews.length}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Strict zero-link policy enforced</span>
        </div>
      </div>

      {/* Review Input Box */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="relative">
          <textarea
            value={newReviewText}
            onChange={(e) => setNewReviewText(e.target.value)}
            placeholder={`What did you think of ${mediaTitle}? Share lawful impressions, pacing, and tone (external links are prohibited)...`}
            rows={3}
            maxLength={2000}
            className={cn(
              "w-full p-3.5 rounded-ctl bg-surface-2 border text-sm text-text placeholder:text-muted transition-colors focus:outline-none focus:ring-1",
              hasUrlError
                ? "border-red-500 focus:ring-red-500"
                : "border-border focus:ring-accent"
            )}
          />

          {/* Character Counter */}
          <div className="absolute right-3 bottom-3 text-[11px] text-muted">
            {newReviewText.length}/2000
          </div>
        </div>

        {/* Live URL warning badge */}
        {hasUrlError && (
          <div
            role="alert"
            className="flex items-center gap-2 p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>
              External website links, domains, or protocols are prohibited on WatchPilot. Please remove any URLs to post your review.
            </span>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="flex items-center gap-2 p-2.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {submitSuccess && (
          <div
            role="status"
            className="flex items-center gap-2 p-2.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium"
          >
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>Review published successfully!</span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <p className="text-xs text-muted">
            Reviews must be respectful, genuine, and text-only.
          </p>

          <button
            type="submit"
            disabled={submitting || hasUrlError || newReviewText.trim().length < 5}
            className="px-4 py-2 rounded-ctl bg-accent text-accent-ink font-semibold text-xs inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            {submitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span>Post Review</span>
          </button>
        </div>
      </form>

      {/* Review List */}
      <div className="flex flex-col gap-3 pt-2">
        {loading ? (
          <div className="py-8 text-center text-xs text-muted animate-pulse">
            Loading community reviews...
          </div>
        ) : reviews.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-border rounded-ctl p-6 flex flex-col items-center justify-center gap-2">
            <MessageSquare className="w-8 h-8 text-muted/40" />
            <p className="text-sm font-medium text-text">No reviews yet</p>
            <p className="text-xs text-muted max-w-sm">
              Be the first to share your thoughts on {mediaTitle}! Your review helps other movie & anime lovers find their next watch.
            </p>
          </div>
        ) : (
          reviews.map((rev) => (
            <article
              key={rev.id}
              className="p-4 rounded-card bg-surface-2/60 border border-border flex flex-col gap-2.5 hover:border-border/80 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-accent/20 text-accent font-bold text-xs flex items-center justify-center">
                    {(rev.user?.displayName || "Member").substring(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-text">
                      {rev.user?.displayName || "Community Member"}
                    </span>
                    <span className="text-[11px] text-muted ml-2">
                      {new Date(rev.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {rev.status && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-surface border border-border text-emerald-400">
                      {rev.status}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setReportingReview(rev)}
                    className="p-1 rounded text-muted hover:text-red-400 hover:bg-surface transition-colors"
                    title="Report review"
                    aria-label="Report review"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-text/90 leading-relaxed whitespace-pre-wrap">
                {rev.body}
              </p>
            </article>
          ))
        )}
      </div>

      {/* Report Modal */}
      {reportingReview && (
        <ReportModal
          isOpen={!!reportingReview}
          onClose={() => setReportingReview(null)}
          targetType="REVIEW"
          targetId={reportingReview.id}
          targetTitle={`Review by ${reportingReview.user?.displayName || "Member"}`}
        />
      )}
    </section>
  );
}
