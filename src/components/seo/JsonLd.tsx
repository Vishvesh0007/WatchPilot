import React from "react";
import { brand } from "@/config/brand";

interface JsonLdProps {
  data: Record<string, unknown> | Array<Record<string, unknown>>;
}

/**
 * Renders a script tag with application/ld+json structured data.
 */
export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

export interface MovieJsonLdProps {
  id: string;
  title: string;
  synopsis?: string | null;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  releaseDate?: Date | string | null;
  rating?: number | null;
  ratingCount?: number | null;
  directors?: string[];
  cast?: string[];
}

export function buildMovieJsonLd(media: MovieJsonLdProps) {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Movie",
    url: `${brand.baseUrl}/title/${media.id}`,
    name: media.title,
    description: media.synopsis || undefined,
    image: media.backdropUrl || media.posterUrl || undefined,
  };

  if (media.releaseDate) {
    const d = typeof media.releaseDate === "string" ? media.releaseDate : media.releaseDate.toISOString();
    schema.datePublished = d.split("T")[0];
  }

  if (media.rating && media.rating > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: media.rating,
      bestRating: 10,
      worstRating: 1,
      ratingCount: media.ratingCount || 100,
    };
  }

  if (media.directors && media.directors.length > 0) {
    schema.director = media.directors.map((name) => ({
      "@type": "Person",
      name,
    }));
  }

  if (media.cast && media.cast.length > 0) {
    schema.actor = media.cast.slice(0, 10).map((name) => ({
      "@type": "Person",
      name,
    }));
  }

  return schema;
}

export interface TvSeriesJsonLdProps {
  id: string;
  title: string;
  synopsis?: string | null;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  releaseDate?: Date | string | null;
  rating?: number | null;
  ratingCount?: number | null;
  numberOfSeasons?: number;
}

export function buildTvSeriesJsonLd(media: TvSeriesJsonLdProps) {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "TVSeries",
    url: `${brand.baseUrl}/title/${media.id}`,
    name: media.title,
    description: media.synopsis || undefined,
    image: media.backdropUrl || media.posterUrl || undefined,
  };

  if (media.releaseDate) {
    const d = typeof media.releaseDate === "string" ? media.releaseDate : media.releaseDate.toISOString();
    schema.startDate = d.split("T")[0];
  }

  if (media.rating && media.rating > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: media.rating,
      bestRating: 10,
      worstRating: 1,
      ratingCount: media.ratingCount || 100,
    };
  }

  if (media.numberOfSeasons && media.numberOfSeasons > 0) {
    schema.numberOfSeasons = media.numberOfSeasons;
  }

  return schema;
}

export interface ItemListItem {
  id: string;
  title: string;
  url?: string;
  image?: string | null;
}

export function buildItemListJsonLd(name: string, items: ItemListItem[], description?: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    description,
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.title,
      url: item.url || `${brand.baseUrl}/title/${item.id}`,
      image: item.image || undefined,
    })),
  };
}

export interface BreadcrumbCrumb {
  name: string;
  url: string;
}

export function buildBreadcrumbJsonLd(crumbs: BreadcrumbCrumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => {
      const fullUrl = crumb.url.startsWith("http")
        ? crumb.url
        : `${brand.baseUrl}${crumb.url.startsWith("/") ? "" : "/"}${crumb.url}`;

      return {
        "@type": "ListItem",
        position: index + 1,
        name: crumb.name,
        item: fullUrl,
      };
    }),
  };
}
