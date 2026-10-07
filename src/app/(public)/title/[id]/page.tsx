import { getMediaDetail } from "@/modules/media/service";
import { TitleView } from "@/components/title/TitleView";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

interface TitlePageProps {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ region?: string; fit?: string }>;
}

export async function generateMetadata({ params, searchParams }: TitlePageProps) {
  const { id } = await params;
  const sp = searchParams ? await searchParams : {};
  const region = sp.region || "IN";

  const media = await getMediaDetail(id, region);
  if (!media) return { title: "Title Not Found — WatchPilot" };

  return {
    title: `${media.title} — Where to Watch Legally | WatchPilot`,
    description:
      media.synopsis ||
      `Find verified legal streaming, rental, and digital purchase options for ${media.title}.`,
    openGraph: {
      title: `${media.title} — Legal Watch Destinations`,
      description: media.synopsis || undefined,
      images: media.backdropUrl ? [media.backdropUrl] : media.posterUrl ? [media.posterUrl] : [],
    },
  };
}

export default async function TitlePage({ params, searchParams }: TitlePageProps) {
  const { id } = await params;
  const sp = searchParams ? await searchParams : {};
  const region = sp.region || "IN";
  const fitScore = sp.fit ? parseFloat(sp.fit) : undefined;

  const media = await getMediaDetail(id, region);
  if (!media) notFound();

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <TitleView
        initialMedia={media}
        initialRegion={region}
        fitScore={fitScore}
      />
    </div>
  );
}
