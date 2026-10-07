import Link from "next/link";
import { brand } from "@/config/brand";

export function Footer() {
  return (
    <footer className="w-full border-t border-border bg-surface text-muted py-12 px-4 sm:px-6 lg:px-8 mt-auto">
      <div className="max-w-[1440px] mx-auto flex flex-col gap-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Brand info */}
          <div className="flex flex-col gap-2">
            <span className="font-display font-semibold text-text text-base tracking-tight">
              {brand.name}
            </span>
            <p className="text-xs text-muted max-w-sm leading-relaxed">
              {brand.tagline} {brand.description}
            </p>
          </div>

          {/* Legal and policy */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-text">
              Transparency & Legal
            </span>
            <div className="flex flex-col gap-1.5 text-xs">
              <Link href={brand.links.terms} className="hover:text-text transition-colors">
                Terms of Service
              </Link>
              <Link href={brand.links.privacy} className="hover:text-text transition-colors">
                Privacy Policy (DPDP 2023)
              </Link>
              <Link href={brand.links.takedown} className="hover:text-text transition-colors">
                Notice & Takedown
              </Link>
              <Link href={brand.links.suggest} className="hover:text-text transition-colors">
                Suggest a Title
              </Link>
            </div>
          </div>

          {/* Contact & Attribution */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-text">
              Contact & Rights
            </span>
            <p className="text-xs text-muted">
              General inquiries:{" "}
              <a href={`mailto:${brand.contactEmail}`} className="text-cue hover:underline">
                {brand.contactEmail}
              </a>
            </p>
            <p className="text-xs text-muted">
              Content removal inquiries:{" "}
              <a href={`mailto:${brand.takedownEmail}`} className="text-cue hover:underline">
                {brand.takedownEmail}
              </a>
            </p>
          </div>
        </div>

        {/* Legal Disclaimer Box */}
        <div className="pt-6 border-t border-border/60 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-[11px] text-faint">
          <p className="max-w-2xl leading-relaxed">
            {brand.attribution.notice} {brand.attribution.metadataNotice}
          </p>
          <p className="whitespace-nowrap">
            &copy; {brand.copyrightYear} {brand.name}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
