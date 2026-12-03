import { getTaxonomies } from "@/modules/media/service";
import Link from "next/link";
import { Globe, Compass } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Browse by Language — WatchPilot",
  description:
    "Explore movies, anime, and series by original, dubbed audio, and subtitle languages.",
};

export default async function LanguagesPage() {
  const { languages } = await getTaxonomies();

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      <div className="flex flex-col gap-1.5 border-b border-border pb-5">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Language &amp; Audio Directory
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
          Browse by Language
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Discover movies, anime, and series across original languages, dubbed audio, and subtitles.
        </p>
      </div>

      {languages.length === 0 ? (
        <div className="w-full py-16 flex flex-col items-center justify-center text-center gap-2 border border-dashed border-border rounded-dialog bg-surface/30">
          <p className="text-sm font-medium text-text">No languages have been configured yet.</p>
          <p className="text-xs text-muted">
            Administrators can create and assign languages from the Taxonomy workspace.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {languages.map((l) => {
            const hrefSlug = l.slug || l.code;
            return (
              <Link
                key={hrefSlug}
                href={`/language/${hrefSlug}`}
                className="group flex flex-col justify-between p-5 rounded-card border border-border bg-surface hover:border-accent hover:shadow-md transition-all duration-200"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display font-semibold text-base text-text group-hover:text-accent transition-colors">
                    {l.name}
                  </span>
                  <Compass className="w-4 h-4 text-muted group-hover:text-accent transition-colors" />
                </div>
                <span className="text-xs text-muted tabular-nums mt-4">
                  {l.count} {l.count === 1 ? "title" : "titles"}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
