import { getTaxonomies } from "@/modules/media/service";
import Link from "next/link";
import { Compass, Film } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Browse by Genre — WatchPilot",
  description: "Explore movies and anime organized by genre classification.",
};

export default async function GenresPage() {
  const { genres } = await getTaxonomies();

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      <div className="flex flex-col gap-1.5 border-b border-border pb-5">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Taxonomy Directory
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
          Browse by Genre
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Select a genre to explore matching cinema, anime, and series.
        </p>
      </div>

      {genres.length === 0 ? (
        <div className="py-12 text-center rounded-card border border-dashed border-border bg-surface/40 text-xs text-muted">
          No genres have been published yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {genres.map((g) => (
            <Link
              key={g.slug}
              href={`/genre/${g.slug}`}
              className="group flex flex-col justify-between p-4 rounded-card border border-border bg-surface hover:border-accent hover:shadow-md transition-all duration-200"
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-semibold text-base text-text group-hover:text-accent transition-colors">
                  {g.name}
                </span>
                <Film className="w-4 h-4 text-muted group-hover:text-accent transition-colors" />
              </div>
              <span className="text-xs text-muted tabular-nums mt-4">
                {g.count} title{g.count === 1 ? "" : "s"}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
