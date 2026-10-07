import React from "react";
import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";
import { JsonLd, buildBreadcrumbJsonLd, BreadcrumbCrumb } from "./JsonLd";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function Breadcrumbs({ items, className = "" }: BreadcrumbsProps) {
  // Always include Home as first crumb
  const allCrumbs: BreadcrumbItem[] = [
    { label: "Home", href: "/" },
    ...items,
  ];

  const jsonLdCrumbs: BreadcrumbCrumb[] = allCrumbs
    .filter((c) => !!c.href)
    .map((c) => ({
      name: c.label,
      url: c.href!,
    }));

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <JsonLd data={buildBreadcrumbJsonLd(jsonLdCrumbs)} />
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          {allCrumbs.map((crumb, index) => {
            const isLast = index === allCrumbs.length - 1;

            return (
              <li key={`${crumb.label}-${index}`} className="flex items-center gap-1.5">
                {index > 0 && (
                  <ChevronRight className="w-3 h-3 text-faint flex-shrink-0" aria-hidden="true" />
                )}

                {isLast || !crumb.href ? (
                  <span
                    className="font-medium text-text truncate max-w-[200px] sm:max-w-none"
                    aria-current="page"
                  >
                    {crumb.label}
                  </span>
                ) : (
                  <Link
                    href={crumb.href}
                    className="hover:text-text transition-colors flex items-center gap-1 hover:underline"
                  >
                    {index === 0 && <Home className="w-3 h-3" aria-hidden="true" />}
                    <span>{crumb.label}</span>
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}
