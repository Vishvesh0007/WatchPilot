import { getMediaDetail } from "@/modules/media/service";
import { TitleView } from "@/components/title/TitleView";
import { constructSeoMetadata } from "@/lib/seo";
import { JsonLd, buildMovieJsonLd, buildTvSeriesJsonLd } from "@/components/seo/JsonLd";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { notFound } from "next/navigation";

export const revalidate = 3600; // 1 hour ISR

interface TitlePageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ region?: string; fit?: string }>;
}

export async function generateMetadata({ params, searchParams }: TitlePageProps) {
  const { id } = await params;
  const sp = searchParams ? await searchParams : {};
  const region = sp.region || "IN";

  const media = await getMediaDetail(id, region);
  if (!media) {
    return constructSeoMetadata({
      title: "Title Not Found",
      description: "The requested title was not found in the WatchPilot catalog.",
      path: `/title/${id}`,
      forceNoIndex: true,
    });
  }

  const isSeries = media.type.includes("SERIES");
  return constructSeoMetadata({
    title: `${media.title} — Where to Watch Legally`,
    description:
      media.synopsis ||
      `Find verified legal streaming, rental, and digital purchase options for ${media.title}.`,
    path: `/title/${id}`,
    ogImage: media.backdropUrl || media.posterUrl,
    ogType: isSeries ? "video.tv_show" : "video.movie",
  });
}

export default async function TitlePage({ params, searchParams }: TitlePageProps) {
  const { id } = await params;
  const sp = searchParams ? await searchParams : {};
  const region = sp.region || "IN";
  const fitScore = sp.fit ? parseFloat(sp.fit) : undefined;

  const media = await getMediaDetail(id, region);
  if (!media) notFound();

  const isSeries = media.type.includes("SERIES");
  const typeLabel = media.type.startsWith("ANIME")
    ? "Anime"
    : isSeries
    ? "Series"
    : "Movies";
  const typeHref = `/${typeLabel.toLowerCase()}`;

  const jsonLdData = isSeries
    ? buildTvSeriesJsonLd({
        id: media.id,
        title: media.title,
        synopsis: media.synopsis,
        posterUrl: media.posterUrl,
        backdropUrl: media.backdropUrl,
        releaseDate: media.releaseDate,
        rating: media.rating,
        ratingCount: media.ratingCount,
        numberOfSeasons: media.seasons?.length || 1,
      })
    : buildMovieJsonLd({
        id: media.id,
        title: media.title,
        synopsis: media.synopsis,
        posterUrl: media.posterUrl,
        backdropUrl: media.backdropUrl,
        releaseDate: media.releaseDate,
        rating: media.rating,
        ratingCount: media.ratingCount,
        directors: media.credits
          ?.filter((c) => c.role.toLowerCase() === "director")
          .map((c) => c.name),
        cast: media.credits
          ?.filter((c) => c.role.toLowerCase() !== "director")
          .map((c) => c.name),
      });

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6">
      <JsonLd data={jsonLdData} />
      <Breadcrumbs
        items={[
          { label: typeLabel, href: typeHref },
          { label: media.title },
        ]}
      />
      <TitleView
        initialMedia={media}
        initialRegion={region}
        fitScore={fitScore}
      />
    </div>
  );
}
