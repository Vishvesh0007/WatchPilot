import { constructSeoMetadata } from "@/lib/seo";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { brand } from "@/config/brand";
import { ShieldCheck, AlertCircle, Lock, Download, Trash2, Sliders } from "lucide-react";

export const metadata = constructSeoMetadata({
  title: "Privacy Policy (DPDP Act 2023)",
  description: `Privacy policy, data rights, and personalization controls for ${brand.name} under the DPDP Act 2023.`,
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex flex-col gap-8">
      <Breadcrumbs items={[{ label: "Privacy Policy" }]} />

      {/* Legal Review Disclaimer Alert */}
      <div className="p-4 rounded-card border border-warning/30 bg-warning/10 flex items-start gap-3 text-warning">
        <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
        <div className="flex flex-col gap-1 text-xs sm:text-sm">
          <span className="font-semibold uppercase tracking-wide">
            Draft Policy — Flagged for Formal Legal Review
          </span>
          <p className="opacity-90 leading-relaxed">
            This Privacy Policy is designed to comply with India&apos;s Digital Personal Data Protection Act, 2023 (DPDPA 2023) and global best practices. Formal legal counsel will verify all statutory notifications prior to commercial deployment.
          </p>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-2 pb-6 border-b border-border">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
          Privacy Policy
        </h1>
        <p className="text-sm text-muted">
          Compliant with India&apos;s Digital Personal Data Protection Act, 2023 (DPDP Act) · Effective October 2026
        </p>
      </div>

      {/* Privacy Pillars Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-card bg-surface-2 border border-border flex flex-col gap-2">
          <div className="w-8 h-8 rounded-ctl bg-accent/15 text-accent flex items-center justify-center">
            <Lock className="w-4 h-4" />
          </div>
          <span className="text-sm font-semibold text-text">Purpose Limitation</span>
          <p className="text-xs text-muted leading-relaxed">
            We only collect data strictly necessary to deliver title recommendations and watchlist tracking.
          </p>
        </div>

        <div className="p-4 rounded-card bg-surface-2 border border-border flex flex-col gap-2">
          <div className="w-8 h-8 rounded-ctl bg-cue/15 text-cue flex items-center justify-center">
            <Sliders className="w-4 h-4" />
          </div>
          <span className="text-sm font-semibold text-text">Memory Transparency</span>
          <p className="text-xs text-muted leading-relaxed">
            All AI recommendation facts and preferences are inspectable, editable, and clearable from your Profile.
          </p>
        </div>

        <div className="p-4 rounded-card bg-surface-2 border border-border flex flex-col gap-2">
          <div className="w-8 h-8 rounded-ctl bg-success/15 text-success flex items-center justify-center">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <span className="text-sm font-semibold text-text">Zero Precise Tracking</span>
          <p className="text-xs text-muted leading-relaxed">
            We never request or record fine GPS location. You select your preferred streaming region manually.
          </p>
        </div>
      </div>

      {/* Detailed Sections */}
      <div className="flex flex-col gap-8 text-sm text-text/90 leading-relaxed">
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-text flex items-center gap-2">
            <span className="text-accent">1.</span> Personal Data We Process
          </h2>
          <p>
            As a <strong>Data Fiduciary</strong> under the DPDP Act 2023, {brand.name} processes only the minimal data elements you provide:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-muted">
            <li>
              <strong>Account Identity:</strong> Email address for authentication and profile management.
            </li>
            <li>
              <strong>Curation Activity:</strong> Saved watchlist items, 1–5 star ratings, and authored reviews.
            </li>
            <li>
              <strong>Personalization Preferences:</strong> Favorite genres, preferred language dubs/subs, and coarse streaming region code (defaulting to India / &quot;IN&quot;).
            </li>
            <li>
              <strong>AI Recommendation Memory:</strong> Structured facts derived from user preferences (e.g., &quot;Prefers psychological thrillers under 120 minutes&quot;).
            </li>
          </ul>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-text flex items-center gap-2">
            <span className="text-accent">2.</span> Consent & User Control
          </h2>
          <p>
            Processing is conducted strictly upon your explicit, informed consent. On your first visit, a consent banner lets you configure personalization and analytics cookies. You may revoke or modify consent at any time via Profile Settings.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-text flex items-center gap-2">
            <span className="text-accent">3.</span> Your Statutory Rights Under DPDP Act 2023
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-card border border-border bg-surface flex flex-col gap-1.5">
              <div className="flex items-center gap-2 text-text font-semibold">
                <Download className="w-4 h-4 text-cue" />
                <span>Right to Data Portability</span>
              </div>
              <p className="text-xs text-muted">
                Export all your account data, watchlist, ratings, reviews, and AI preferences as a structured JSON file at any time from your Profile page.
              </p>
            </div>

            <div className="p-4 rounded-card border border-border bg-surface flex flex-col gap-1.5">
              <div className="flex items-center gap-2 text-text font-semibold">
                <Trash2 className="w-4 h-4 text-danger" />
                <span>Right to Erasure & Deletion</span>
              </div>
              <p className="text-xs text-muted">
                Permanently purge your account, profile, ratings, watchlist, and AI memory models with a single click. Deletion is instantaneous and permanent.
              </p>
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-text flex items-center gap-2">
            <span className="text-accent">4.</span> Grievance Officer & Contact
          </h2>
          <p>
            In compliance with the DPDP Act 2023 and the Information Technology Rules, you may submit queries, exercise data rights, or lodge grievances with our designated Grievance Officer:
          </p>
          <div className="p-4 rounded-card bg-surface-2 border border-border text-xs text-muted flex flex-col gap-1">
            <span className="font-semibold text-text">Grievance Officer: Legal & Data Privacy Team</span>
            <span>Platform: {brand.name}</span>
            <span>
              Email:{" "}
              <a href={`mailto:${brand.contactEmail}`} className="text-cue hover:underline">
                {brand.contactEmail}
              </a>
            </span>
            <span>Statutory Redressal SLA: Within 30 days of receipt</span>
          </div>
        </section>
      </div>
    </div>
  );
}
