import { getMediaList, getTaxonomies } from "@/modules/media/service";
import { CatalogExplorer } from "@/components/discovery/CatalogExplorer";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd, buildItemListJsonLd } from "@/components/seo/JsonLd";
import { constructSeoMetadata } from "@/lib/seo";
import { Compass, Sparkles } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

export const revalidate = 1800; // 30 minutes ISR

interface GenrePageProps {
  params: Promise<{ slug: string }>;
}

const genreIntros: Record<string, string> = {
  animation:
    "Immerse yourself in breathtaking hand-drawn and digital animation masterworks spanning groundbreaking Japanese anime features and global storytelling.",
  action:
    "High-octane choreography, relentless pacing, and spectacular visual setpieces from top-rated martial arts classics to modern sci-fi thrillers.",
  drama:
    "Deeply moving character studies, poignant cinematic narratives, and award-winning emotional journeys anchored by powerhouse performances.",
  fantasy:
    "Enchanted realms, folklore legends, and mythic adventures that transport viewers beyond reality into rich imaginative worlds.",
  "sci-fi":
    "Mind-bending futuristic visions, artificial intelligence dilemmas, and cosmic explorations investigating humanity's destiny.",
  romance:
    "Tender connections, heartbreak, and timeless stories of love told through evocative visual poetry and memorable pairings.",
};

export async function generateMetadata({ params }: GenrePageProps) {
  const { slug } = await params;
  const name = slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  const catalogRes = await getMediaList({ genre: slug, limit: 24 }).catch(() => ({
    items: [],
  }));

  const intro =
    genreIntros[slug.toLowerCase()] ||
    `Curated discovery for ${name} cinematic titles and anime productions available legally across verified streaming providers.`;

  return constructSeoMetadata({
    title: `Best ${name} Movies & Anime`,
    description: `Discover top rated ${name} movies and anime with legal streaming providers and verified watch options.`,
    path: `/genre/${slug}`,
    itemCount: catalogRes.items.length,
    intro,
  });
}

export default async function GenrePage({ params }: GenrePageProps) {
  const { slug } = await params;
  if (!slug) notFound();

  const genreName = slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  const [catalogRes, taxonomies] = await Promise.all([
    getMediaList({ genre: slug, limit: 24 }),
    getTaxonomies(),
  ]);

  const matchedGenre = taxonomies.genres.find(
    (g) => g.slug.toLowerCase() === slug.toLowerCase()
  );
  if (!matchedGenre && catalogRes.items.length === 0) {
    notFound();
  }

  const displayGenreName = matchedGenre?.name || genreName;

  const intro =
    genreIntros[slug.toLowerCase()] ||
    `Explore top-rated ${genreName} movies and series verified across licensed digital streaming destinations.`;

  const relatedGenres = taxonomies.genres.filter((g) => g.slug !== slug).slice(0, 8);

  const itemListJsonLd = buildItemListJsonLd(
    `Top ${genreName} Titles`,
    catalogRes.items.map((i) => ({
      id: i.id,
      title: i.title,
      image: i.posterUrl || i.backdropUrl,
    })),
    intro
  );

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col gap-8">
      <JsonLd data={itemListJsonLd} />

      <Breadcrumbs
        items={[
          { label: "Genres", href: "/genres" },
          { label: displayGenreName },
        ]}
      />

      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-border pb-6">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Genre Classification
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
          {displayGenreName}
        </h1>
        <p className="text-xs sm:text-sm text-muted max-w-3xl leading-relaxed">
          {intro}
        </p>
      </div>

      <CatalogExplorer
        initialItems={catalogRes.items}
        initialPagination={catalogRes.pagination}
        genres={taxonomies.genres}
        languages={taxonomies.languages}
        moods={taxonomies.moods}
        title={`${displayGenreName} Titles`}
      />

      {/* Related Genres Internal Linking */}
      {relatedGenres.length > 0 && (
        <section aria-label="Explore Related Genres" className="mt-8 pt-6 border-t border-border flex flex-col gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            <span>Explore Related Genres</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {relatedGenres.map((g) => (
              <Link
                key={g.slug}
                href={`/genre/${g.slug}`}
                className="px-3 py-1.5 rounded-chip text-xs font-medium border border-border bg-surface hover:border-accent hover:text-accent transition-all"
              >
                {g.name}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
