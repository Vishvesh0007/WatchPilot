import { getMediaById } from "@/modules/media/service";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Star,
  Clock,
  Calendar,
  Globe,
  ExternalLink,
  ShieldCheck,
  ArrowLeft,
  Bookmark,
} from "lucide-react";

export const dynamic = "force-dynamic";

interface TitlePageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: TitlePageProps) {
  const { id } = await params;
  const media = await getMediaById(id);
  if (!media) return { title: "Title Not Found — WatchPilot" };

  return {
    title: `${media.title} — Where to Watch Legally | WatchPilot`,
    description: media.synopsis || `Find legal streaming and rental options for ${media.title}.`,
  };
}

export default async function TitlePage({ params }: TitlePageProps) {
  const { id } = await params;
  const media = await getMediaById(id);

  if (!media) notFound();

  const year = media.releaseDate
    ? new Date(media.releaseDate).getFullYear()
    : null;

  const runtime = media.runtimeMinutes
    ? `${Math.floor(media.runtimeMinutes / 60)}h ${media.runtimeMinutes % 60}m`
    : null;

  return (
    <div className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      {/* Back button */}
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-text transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to catalog</span>
        </Link>
      </div>

      {/* Main hero showcase */}
      <div className="flex flex-col md:flex-row gap-6 md:gap-10 items-start">
        {/* Poster */}
        <div className="relative w-48 sm:w-64 aspect-[2/3] rounded-poster overflow-hidden bg-surface-2 border border-border shadow-xl flex-shrink-0">
          {media.posterUrl ? (
            <Image
              src={media.posterUrl}
              alt={`${media.title} poster`}
              fill
              priority
              sizes="(max-width: 640px) 192px, 256px"
              className="object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-faint text-sm">
              No Poster
            </div>
          )}
        </div>

        {/* Title Details */}
        <div className="flex-1 flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 text-xs font-bold uppercase rounded bg-accent text-accent-ink shadow-sm">
              {media.type.replace("_", " ")}
            </span>
            {media.rating && (
              <span className="flex items-center gap-1 px-2 py-0.5 text-xs font-bold rounded bg-surface border border-border text-accent tabular-nums">
                <Star className="w-3.5 h-3.5 fill-accent" />
                <span>{media.rating.toFixed(1)} / 10</span>
                <span className="text-muted text-[10px] font-normal">
                  ({media.ratingCount?.toLocaleString() || "Verified"})
                </span>
              </span>
            )}
          </div>

          <div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-text">
              {media.title}
            </h1>
            {media.originalTitle && media.originalTitle !== media.title && (
              <p className="text-sm text-muted mt-1 font-serif italic">
                {media.originalTitle}
              </p>
            )}
          </div>

          {/* Metadata chips */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
            {year && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-accent" />
                <span>{year}</span>
              </span>
            )}
            {runtime && (
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-cue" />
                <span>{runtime}</span>
              </span>
            )}
            {media.originCountry && (
              <span className="flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-muted" />
                <span>{media.originCountry}</span>
              </span>
            )}
          </div>

          {/* Genres & Moods */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {media.genres.map((g) => (
              <Link
                key={g}
                href={`/genre/${g.toLowerCase()}`}
                className="px-2.5 py-1 rounded-chip text-xs bg-surface-2 border border-border text-text hover:border-accent hover:text-accent transition-colors"
              >
                {g}
              </Link>
            ))}
            {media.moods.map((m) => (
              <span
                key={m}
                className="px-2.5 py-1 rounded-chip text-xs bg-accent/10 border border-accent/20 text-accent font-medium"
              >
                #{m}
              </span>
            ))}
          </div>

          {/* Synopsis */}
          <div className="pt-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted mb-1.5">
              Synopsis
            </h3>
            <p className="text-sm text-text leading-relaxed">
              {media.synopsis || "Detailed catalog synopsis available soon."}
            </p>
          </div>

          {/* Languages */}
          {media.languages.length > 0 && (
            <div className="text-xs text-muted">
              <span className="font-semibold text-text">Audio / Subtitles: </span>
              <span>{media.languages.map((l) => l.toUpperCase()).join(", ")}</span>
            </div>
          )}
        </div>
      </div>

      {/* Where to watch: Verified legal availability section */}
      <section
        aria-label="Legal Where to Watch Options"
        className="mt-4 p-6 sm:p-8 rounded-dialog border border-border bg-surface flex flex-col gap-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-accent" />
            <h2 className="font-display font-bold text-lg sm:text-xl text-text">
              Where to Watch (Legal & Verified)
            </h2>
          </div>
          <p className="text-xs text-muted">
            All links direct to official licensed providers in your region.
          </p>
        </div>

        {media.availability.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted">
            No authorized digital streaming providers currently registered for this title. Check
            back soon as regional licenses update.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {media.availability.map((av, idx) => (
              <a
                key={idx}
                href={av.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group p-4 rounded-card border border-border bg-surface-2 hover:border-accent hover:bg-surface-3 transition-all flex items-center justify-between gap-3 shadow-sm"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-semibold text-sm text-text group-hover:text-accent transition-colors">
                      {av.provider}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                        av.type === "SUBSCRIPTION"
                          ? "bg-av-subscription/15 text-av-subscription border border-av-subscription/20"
                          : av.type === "RENT"
                            ? "bg-av-rent/15 text-av-rent border border-av-rent/20"
                            : "bg-surface text-text border border-border"
                      }`}
                    >
                      {av.type}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted">
                    Region: {av.region}
                    {av.price ? ` · ${av.currency || "$"}${av.price}` : ""}
                  </span>
                </div>

                <div className="p-2 rounded-ctl bg-surface border border-border group-hover:bg-accent group-hover:text-accent-ink transition-colors flex-shrink-0">
                  <ExternalLink className="w-4 h-4" />
                </div>
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
