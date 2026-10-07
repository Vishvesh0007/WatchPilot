"use client";

import { useState } from "react";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { brand } from "@/config/brand";
import { ShieldCheck, AlertCircle, Send, CheckCircle2, FileText, Mail } from "lucide-react";

export default function TakedownPage() {
  const [formData, setFormData] = useState({
    claimantName: "",
    claimantEmail: "",
    organization: "",
    workTitle: "",
    infringingUrl: "",
    description: "",
    goodFaithConfirmation: false,
    accuracyStatement: false,
    signature: "",
    hp_trap: "", // Bot trap
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/v1/takedown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || "Failed to submit takedown request.");
      }

      setSubmittedTicket(json.ticketId);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex flex-col gap-8">
      <Breadcrumbs items={[{ label: "Notice & Takedown" }]} />

      {/* Header */}
      <div className="flex flex-col gap-2 pb-6 border-b border-border">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
          Notice & Takedown Procedure
        </h1>
        <p className="text-sm text-muted">
          DMCA & Indian IT Rules 2021 Grievance Redressal Process · SLA: 36 Hours
        </p>
      </div>

      {/* Explanatory banner */}
      <div className="p-4 rounded-card bg-surface-2 border border-border flex flex-col gap-2 text-xs sm:text-sm text-muted">
        <div className="flex items-center gap-2 font-semibold text-text">
          <ShieldCheck className="w-4 h-4 text-accent" />
          <span>Notice to Copyright Owners & Content Licensors</span>
        </div>
        <p className="leading-relaxed">
          {brand.name} respects the intellectual property rights of others. <strong>{brand.name} does not host, upload, or transmit any video files, media downloads, torrents, or streaming servers.</strong>
        </p>
        <p className="leading-relaxed">
          If you believe metadata, artwork, or an external link on {brand.name} infringes your copyright or requires correction, please submit the statutory notice below or email us directly at{" "}
          <a href={`mailto:${brand.takedownEmail}`} className="text-cue hover:underline">
            {brand.takedownEmail}
          </a>
          .
        </p>
      </div>

      {/* Success State */}
      {submittedTicket ? (
        <div className="p-6 rounded-dialog border border-success/30 bg-success/10 flex flex-col items-center text-center gap-4">
          <div className="w-12 h-12 rounded-full bg-success/20 text-success flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="flex flex-col gap-1.5 max-w-md">
            <h2 className="font-display text-xl font-bold text-text">
              Notice Successfully Received
            </h2>
            <p className="text-xs text-muted leading-relaxed">
              Your takedown notice has been logged under ticket number:
            </p>
            <span className="font-mono text-sm font-bold text-success bg-surface px-3 py-1 rounded border border-success/30">
              {submittedTicket}
            </span>
            <p className="text-xs text-muted mt-2">
              Our compliance team will review the submitted URL and take appropriate action within 36 hours.
            </p>
          </div>
        </div>
      ) : (
        /* Form */
        <form
          onSubmit={handleSubmit}
          className="p-6 sm:p-8 rounded-dialog border border-border bg-surface flex flex-col gap-6 shadow-sm"
        >
          {error && (
            <div className="p-3.5 rounded-card bg-danger/10 border border-danger/30 text-danger text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Hidden Honeypot Trap */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="hp_trap">Leave blank</label>
            <input
              id="hp_trap"
              type="text"
              value={formData.hp_trap}
              onChange={(e) => setFormData({ ...formData, hp_trap: e.target.value })}
              tabIndex={-1}
              autoComplete="off"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="claimantName" className="text-xs font-medium text-text">
                Full Name / Authorized Agent <span className="text-danger">*</span>
              </label>
              <input
                id="claimantName"
                type="text"
                required
                value={formData.claimantName}
                onChange={(e) => setFormData({ ...formData, claimantName: e.target.value })}
                placeholder="Jane Doe"
                className="h-10 px-3 rounded-field border border-border bg-surface-2 text-sm text-text focus:outline-none focus:border-accent"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="claimantEmail" className="text-xs font-medium text-text">
                Contact Email <span className="text-danger">*</span>
              </label>
              <input
                id="claimantEmail"
                type="email"
                required
                value={formData.claimantEmail}
                onChange={(e) => setFormData({ ...formData, claimantEmail: e.target.value })}
                placeholder="legal@rightsowner.com"
                className="h-10 px-3 rounded-field border border-border bg-surface-2 text-sm text-text focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="organization" className="text-xs font-medium text-text">
                Organization / Rights Owner (Optional)
              </label>
              <input
                id="organization"
                type="text"
                value={formData.organization}
                onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                placeholder="Studio / Distribution Corp"
                className="h-10 px-3 rounded-field border border-border bg-surface-2 text-sm text-text focus:outline-none focus:border-accent"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="workTitle" className="text-xs font-medium text-text">
                Title of Copyrighted Work <span className="text-danger">*</span>
              </label>
              <input
                id="workTitle"
                type="text"
                required
                value={formData.workTitle}
                onChange={(e) => setFormData({ ...formData, workTitle: e.target.value })}
                placeholder="e.g. Inception (2010)"
                className="h-10 px-3 rounded-field border border-border bg-surface-2 text-sm text-text focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="infringingUrl" className="text-xs font-medium text-text">
              WatchPilot URL Under Notice <span className="text-danger">*</span>
            </label>
            <input
              id="infringingUrl"
              type="text"
              required
              value={formData.infringingUrl}
              onChange={(e) => setFormData({ ...formData, infringingUrl: e.target.value })}
              placeholder="e.g. /title/movie-spirited-away-2001"
              className="h-10 px-3 rounded-field border border-border bg-surface-2 text-sm text-text focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="description" className="text-xs font-medium text-text">
              Detailed Description of Claim <span className="text-danger">*</span>
            </label>
            <textarea
              id="description"
              required
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Explain the nature of the claim (e.g. expired licensing link, artwork misattribution)..."
              className="p-3 rounded-field border border-border bg-surface-2 text-sm text-text focus:outline-none focus:border-accent resize-none"
            />
          </div>

          {/* Statutory Statements */}
          <div className="flex flex-col gap-3 pt-2 border-t border-border/60">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-muted">
              <input
                type="checkbox"
                required
                checked={formData.goodFaithConfirmation}
                onChange={(e) => setFormData({ ...formData, goodFaithConfirmation: e.target.checked })}
                className="mt-0.5 rounded border-border text-accent focus:ring-accent"
              />
              <span>
                I have a good faith belief that the identified use is not authorized by the copyright owner, its agent, or the law.
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-muted">
              <input
                type="checkbox"
                required
                checked={formData.accuracyStatement}
                onChange={(e) => setFormData({ ...formData, accuracyStatement: e.target.checked })}
                className="mt-0.5 rounded border-border text-accent focus:ring-accent"
              />
              <span>
                The information in this notification is accurate, and under penalty of perjury, I am the owner or authorized to act on behalf of the owner of an exclusive right that is allegedly infringed.
              </span>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
            <div className="w-full sm:w-1/2 flex flex-col gap-1.5">
              <label htmlFor="signature" className="text-xs font-medium text-text">
                Electronic Signature (Full Legal Name) <span className="text-danger">*</span>
              </label>
              <input
                id="signature"
                type="text"
                required
                value={formData.signature}
                onChange={(e) => setFormData({ ...formData, signature: e.target.value })}
                placeholder="/s/ Jane Doe"
                className="h-10 px-3 rounded-field border border-border bg-surface-2 text-sm text-text focus:outline-none focus:border-accent"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto self-end px-6 py-2.5 rounded-ctl bg-accent text-accent-ink font-semibold text-xs inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? "Submitting Notice…" : "Submit Formal Notice"}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
