import { getMediaList, getTaxonomies } from "@/modules/media/service";
import { CatalogExplorer } from "@/components/discovery/CatalogExplorer";
import { Breadcrumbs } from "@/components/seo/Breadcrumbs";
import { JsonLd, buildItemListJsonLd } from "@/components/seo/JsonLd";
import { constructSeoMetadata } from "@/lib/seo";
import { Sparkles } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

interface MoodPageProps {
  params: Promise<{ slug: string }>;
}

const moodIntros: Record<string, string> = {
  "mind-bending":
    "Reality-distorting narratives, metaphysical questions, and intricate psychological labyrinths that challenge perception.",
  "dark-gritty":
    "Raw, uncompromising atmospheres depicting moral ambiguity, intense survival struggles, and visceral stakes.",
  emotional:
    "Heart-stirring character bonds, profound sacrifice, and cathartic dramas designed to leave a lasting resonance.",
  "feel-good":
    "Uplifting stories, heartwarming camaraderie, and optimism that renew your spirits in under two hours.",
  funny:
    "Clever situational comedies, satirical parodies, and laugh-out-loud antics with sharp comic timing.",
  tense:
    "Edge-of-your-seat suspense, ticking clocks, and escalating stakes where every decision has high consequences.",
};

export async function generateMetadata({ params }: MoodPageProps) {
  const { slug } = await params;
  const name = slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  const catalogRes = await getMediaList({ mood: slug, limit: 24 }).catch(() => ({
    items: [],
  }));

  const intro =
    moodIntros[slug.toLowerCase()] ||
    `Curated titles matching the ${name} mood with verified legal streaming options.`;

  return constructSeoMetadata({
    title: `${name} Movies & Anime`,
    description: `Discover top rated ${name} movies and anime selected for your evening mood with legal watch options.`,
    path: `/mood/${slug}`,
    itemCount: catalogRes.items.length,
    intro,
  });
}

export default async function MoodPage({ params }: MoodPageProps) {
  const { slug } = await params;
  if (!slug) notFound();

  const moodName = slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  const [catalogRes, taxonomies] = await Promise.all([
    getMediaList({ mood: slug, limit: 24 }),
    getTaxonomies(),
  ]);

  const matchedMood = taxonomies.moods.find(
    (m) => m.slug.toLowerCase() === slug.toLowerCase()
  );
  if (!matchedMood && catalogRes.items.length === 0) {
    notFound();
  }

  const displayMoodName = matchedMood?.name || moodName;

  const intro =
    moodIntros[slug.toLowerCase()] ||
    `Explore verified movies and anime that capture a ${displayMoodName} vibe, available legally across authorized providers.`;

  const relatedMoods = taxonomies.moods.filter((m) => m.slug !== slug).slice(0, 8);

  const itemListJsonLd = buildItemListJsonLd(
    `${displayMoodName} Discovery Titles`,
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
          { label: "Moods", href: "/moods" },
          { label: displayMoodName },
        ]}
      />

      {/* Header */}
      <div className="flex flex-col gap-2 border-b border-border pb-6">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent" />
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Atmosphere & Mood
          </span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-text">
          {displayMoodName}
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
        fixedMood={slug}
        title={`${displayMoodName} Picks`}
      />

      {/* Related Moods Internal Linking */}
      {relatedMoods.length > 0 && (
        <section aria-label="Explore Related Moods" className="mt-8 pt-6 border-t border-border flex flex-col gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            <span>Explore Other Moods</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {relatedMoods.map((m) => (
              <Link
                key={m.slug}
                href={`/mood/${m.slug}`}
                className="px-3 py-1.5 rounded-chip text-xs font-medium border border-border bg-surface hover:border-accent hover:text-accent transition-all"
              >
                {m.name}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
