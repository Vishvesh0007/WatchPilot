"use client";

import { useState } from "react";
import { X, Flag, AlertTriangle, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetType: "REVIEW" | "MEDIA" | "OTHER";
  targetId: string;
  targetTitle?: string;
}

const REPORT_REASONS = [
  "Spam or contains unauthorized external links",
  "Harassment, hate speech, or abuse",
  "Misleading or factually incorrect information",
  "Off-topic or irrelevant commentary",
  "Copyright infringement or unauthorized distribution",
  "Other policy violation",
];

export function ReportModal({
  isOpen,
  onClose,
  targetType,
  targetId,
  targetTitle,
}: ReportModalProps) {
  const [selectedReason, setSelectedReason] = useState(REPORT_REASONS[0]);
  const [customDetails, setCustomDetails] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const reasonCombined = customDetails.trim()
        ? `${selectedReason}: ${customDetails.trim()}`
        : selectedReason;

      const res = await fetch("/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          reason: reasonCombined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to submit report");
      }

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        setCustomDetails("");
        onClose();
      }, 1800);
    } catch (err: any) {
      setError(err.message || "Failed to submit report. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div
        className="w-full max-w-md bg-surface border border-border rounded-card shadow-2xl p-6 text-text flex flex-col gap-4 relative"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-ctl hover:bg-surface-2 text-muted hover:text-text transition-colors"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 text-accent">
          <Flag className="w-5 h-5" />
          <h2 id="report-modal-title" className="text-base font-semibold text-text">
            Report Content
          </h2>
        </div>

        {targetTitle && (
          <p className="text-xs text-muted">
            Reporting: <span className="text-text font-medium">{targetTitle}</span>
          </p>
        )}

        {success ? (
          <div className="py-8 flex flex-col items-center justify-center text-center gap-2">
            <div className="w-12 h-12 rounded-full bg-accent/20 text-accent flex items-center justify-center">
              <Check className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-text">Report Submitted</p>
            <p className="text-xs text-muted">
              Thank you for keeping WatchPilot safe and lawful. Our moderators will review this.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-medium text-text mb-1.5">
                Select a violation reason:
              </label>
              <div className="space-y-1.5">
                {REPORT_REASONS.map((r) => (
                  <label
                    key={r}
                    className={cn(
                      "flex items-center gap-2 p-2 rounded text-xs cursor-pointer border transition-colors",
                      selectedReason === r
                        ? "bg-accent/10 border-accent text-text font-medium"
                        : "bg-surface-2 border-border text-muted hover:text-text"
                    )}
                  >
                    <input
                      type="radio"
                      name="reportReason"
                      value={r}
                      checked={selectedReason === r}
                      onChange={() => setSelectedReason(r)}
                      className="accent-accent"
                    />
                    <span>{r}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-text mb-1">
                Additional Details (Optional):
              </label>
              <textarea
                value={customDetails}
                onChange={(e) => setCustomDetails(e.target.value)}
                rows={3}
                placeholder="Provide additional context for moderators..."
                maxLength={500}
                className="w-full text-xs p-2.5 rounded-ctl bg-surface-2 border border-border text-text placeholder:text-faint focus:outline-none focus:ring-1 focus:ring-accent"
              />
            </div>

            {error && (
              <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-3.5 py-2 rounded-ctl border border-border bg-surface text-text hover:bg-surface-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 rounded-ctl bg-accent text-accent-ink hover:opacity-95 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Flag className="w-3.5 h-3.5" />}
                <span>Submit Report</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
