import { constructSeoMetadata } from "@/lib/seo";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { brand } from "@/config/brand";
import { ShieldCheck, AlertCircle } from "lucide-react";

export const metadata = constructSeoMetadata({
  title: "Terms of Service",
  description: `Terms of Service and legal platform usage policies for ${brand.name}.`,
  path: "/terms",
});

export default function TermsPage() {
  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex flex-col gap-8">
      <Breadcrumbs items={[{ label: "Terms of Service" }]} />

      {/* Legal Review Disclaimer Alert */}
      <div className="p-4 rounded-card border border-warning/30 bg-warning/10 flex items-start gap-3 text-warning">
        <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
        <div className="flex flex-col gap-1 text-xs sm:text-sm">
          <span className="font-semibold uppercase tracking-wide">
            Draft Policy — Flagged for Formal Legal Review
          </span>
          <p className="opacity-90 leading-relaxed">
            This document outlines the lawful operational terms for WatchPilot. Prior to commercial public launch, exact terms will be reviewed and finalized by qualified legal counsel in accordance with applicable Indian and international regulations.
          </p>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col gap-2 pb-6 border-b border-border">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-text">
          Terms of Service
        </h1>
        <p className="text-sm text-muted">
          Last updated: October 2026 · Effective upon platform deployment
        </p>
      </div>

      {/* Content */}
      <div className="flex flex-col gap-8 text-sm text-text/90 leading-relaxed">
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-text flex items-center gap-2">
            <span className="text-accent">1.</span> Platform Nature & Lawful Boundary
          </h2>
          <p>
            {brand.name} is strictly a movie, anime, and series discovery, recommendations, and legal watch-provider availability indexing platform.
          </p>
          <div className="p-4 rounded-card bg-surface-2 border border-border text-xs text-muted flex flex-col gap-2">
            <p className="font-medium text-text">
              Important Legal Clarification:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                {brand.name} does <strong>not</strong> host, upload, store, stream, or distribute any video files or unauthorized media copies.
              </li>
              <li>
                All watch destination links direct users to verified, legitimate, licensed third-party streaming and rental providers (such as Netflix, Prime Video, Disney+ Hotstar, Crunchyroll, etc.).
              </li>
              <li>
                We do not circumvent digital rights management protections, conceal media origins, or proxy video streams.
              </li>
            </ul>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-text flex items-center gap-2">
            <span className="text-accent">2.</span> User Accounts & Conduct
          </h2>
          <p>
            By creating an account on {brand.name}, you agree to:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-muted">
            <li>Provide accurate account contact information.</li>
            <li>Maintain the confidentiality of your session and credentials.</li>
            <li>
              Submit honest reviews and ratings without commercial solicitation, hate speech, or abuse.
            </li>
            <li>
              <strong>Strict Zero-URL Policy:</strong> User reviews, profile descriptions, and title suggestions must never include URLs, external hyperlinks, mirrors, or cyberlocker references. Any submission containing external links or addresses will be automatically blocked.
            </li>
          </ul>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-text flex items-center gap-2">
            <span className="text-accent">3.</span> Availability & Pricing Accuracy
          </h2>
          <p>
            Watch-provider availability, subscription plans, rental fees, and regional access tiers are refreshed periodically from verified catalog adapters. While we strive for continuous freshness, provider licensing changes occur frequently. Users are encouraged to verify final pricing and regional availability on the official provider website before completing transactions.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-text flex items-center gap-2">
            <span className="text-accent">4.</span> Intellectual Property & Attribution
          </h2>
          <p>
            All movie titles, series names, posters, synopsis text, and artwork displayed on {brand.name} are the intellectual property of their respective creators, producers, studios, and distributors. Metadata is utilized under lawful catalog integration and attribution guidelines (TMDB, JustWatch).
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-text flex items-center gap-2">
            <span className="text-accent">5.</span> Notice & Takedown Procedure
          </h2>
          <p>
            Copyright owners or authorized representatives may request removal or modification of metadata indexing by submitting a formal notice through our dedicated{" "}
            <a href={brand.links.takedown} className="text-cue hover:underline font-medium">
              Notice & Takedown Portal
            </a>
            . We process valid requests within statutory timelines.
          </p>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-display text-xl font-bold text-text flex items-center gap-2">
            <span className="text-accent">6.</span> Governing Law & Jurisdiction
          </h2>
          <p>
            These Terms of Service are governed by and construed in accordance with the laws of India, including the Information Technology Act, 2000 and the Digital Personal Data Protection Act, 2023. Any disputes arising shall be subject to the exclusive jurisdiction of the competent courts in Bengaluru, Karnataka, India.
          </p>
        </section>
      </div>
    </div>
  );
}
