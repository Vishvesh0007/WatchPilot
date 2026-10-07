import { getMediaDetail } from "@/modules/media/service";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd, buildItemListJsonLd } from "@/components/seo/JsonLd";
import { constructSeoMetadata } from "@/lib/seo";
import { MediaCard } from "@/components/media/MediaCard";
import { Sparkles, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

export const revalidate = 3600; // 1 hour ISR

interface SimilarPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: SimilarPageProps) {
  const { id } = await params;
  const media = await getMediaDetail(id);
  if (!media) {
    return constructSeoMetadata({
      title: "Similar Titles Not Found",
      description: "Not found",
      path: `/title/${id}/similar`,
      forceNoIndex: true,
    });
  }

  const isAnime = media.type.startsWith("ANIME");
  const keyword = isAnime ? "Anime" : "Movies";
  const title = `${keyword} Like ${media.title} — Similar Recommendations`;
  const description = `Discover top-rated ${keyword.toLowerCase()} similar to ${media.title}. Explore shared themes, matching genres, and legal where-to-watch availability.`;

  return constructSeoMetadata({
    title,
    description,
    path: `/title/${id}/similar`,
    itemCount: media.similar?.length || 0,
    intro: description,
    ogImage: media.backdropUrl || media.posterUrl,
  });
}

export default async function SimilarTitlesPage({ params }: SimilarPageProps) {
  const { id } = await params;
  const media = await getMediaDetail(id);
  if (!media) notFound();

  const isAnime = media.type.startsWith("ANIME");
  const isSeries = media.type.includes("SERIES");
  const typeLabel = isAnime ? "Anime" : isSeries ? "Series" : "Movies";
  const typeHref = `/${typeLabel.toLowerCase()}`;

  const similarList = media.similar || [];
  const headline = `${isAnime ? "Anime" : "Movies"} Like ${media.title}`;

  const itemListJsonLd = buildItemListJsonLd(
    headline,
    similarList.map((s) => ({
      id: s.id,
      title: s.title,
      image: s.posterUrl || s.backdropUrl,
    })),
    `Recommended discoveries for fans of ${media.title}.`
  );

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      <JsonLd data={itemListJsonLd} />

      <Breadcrumbs
        items={[
          { label: typeLabel, href: typeHref },
          { label: media.title, href: `/title/${media.id}` },
          { label: `Similar to ${media.title}` },
        ]}
      />

      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-border pb-6">
        <Link
          href={`/title/${media.id}`}
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-text transition-colors w-fit"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to {media.title}</span>
        </Link>
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Similar Discoveries
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
          {headline}
        </h1>
        <p className="text-xs sm:text-sm text-muted max-w-3xl leading-relaxed">
          Looking for stories with the same emotional tone, intricate worldbuilding, or compelling pacing as{" "}
          <strong className="text-text font-semibold">{media.title}</strong>? Here are hand-selected cinematic companions with verified legal watch availability.
        </p>
      </div>

      {/* Similar Titles Grid */}
      {similarList.length === 0 ? (
        <div className="p-12 text-center text-muted text-sm rounded-card border border-border bg-surface">
          No similar titles found in catalog yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {similarList.map((item) => (
            <MediaCard key={item.id} media={item} />
          ))}
        </div>
      )}
    </div>
  );
}
