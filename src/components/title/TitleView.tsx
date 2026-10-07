"use client";

import { useState } from "react";
import { MediaDetail } from "@/modules/media/service";
import { TitleHero } from "./TitleHero";
import { AvailabilityTable } from "./AvailabilityTable";
import { TrailerModal } from "./TrailerModal";
import { TitleStoryDetails } from "./TitleStoryDetails";
import { TitleCastCrew } from "./TitleCastCrew";
import { TitleSeasonsEpisodes } from "./TitleSeasonsEpisodes";
import { SimilarTitlesRail } from "./SimilarTitlesRail";
import { TitleRightRail } from "./TitleRightRail";
import { ReviewSection } from "@/components/user/ReviewSection";

interface TitleViewProps {
  initialMedia: MediaDetail;
  initialRegion?: string;
  fitScore?: number;
}

export function TitleView({
  initialMedia,
  initialRegion = "IN",
  fitScore,
}: TitleViewProps) {
  const [media, setMedia] = useState<MediaDetail>(initialMedia);
  const [currentRegion, setCurrentRegion] = useState(initialRegion);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [isLoadingRegion, setIsLoadingRegion] = useState(false);

  const handleRegionChange = async (newRegion: string) => {
    setCurrentRegion(newRegion);
    setIsLoadingRegion(true);
    try {
      const res = await fetch(`/api/v1/media/${media.id}?region=${newRegion}`);
      if (res.ok) {
        const data = await res.json();
        if (data.media) {
          setMedia(data.media);
        }
      }
    } catch {
      // keep current data on network failure
    } finally {
      setIsLoadingRegion(false);
    }
  };

  return (
    <div className="w-full flex flex-col gap-8">
      {/* 1. Cinematic Hero Section */}
      <TitleHero
        media={media}
        fitScore={fitScore}
        onOpenTrailer={() => setTrailerOpen(true)}
      />

      {/* 2. Main Content Split: Left details & tables + Right sidebar rail */}
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Left Primary Column */}
        <div className="flex-1 w-full flex flex-col gap-8">
          {/* Availability Table */}
          <AvailabilityTable
            grouped={media.groupedAvailability}
            currentRegion={currentRegion}
            onRegionChange={handleRegionChange}
            attribution={media.attribution}
            mediaTitle={media.title}
          />

          {/* Story & Classifications */}
          <TitleStoryDetails media={media} />

          {/* Cast & Crew */}
          <TitleCastCrew credits={media.credits} />

          {/* Seasons & Episodes (for series/anime) */}
          <TitleSeasonsEpisodes seasons={media.seasons} />

          {/* Similar Titles Rail */}
          <SimilarTitlesRail items={media.similar} />

          {/* Community Reviews Section */}
          <ReviewSection mediaId={media.id} mediaTitle={media.title} />
        </div>

        {/* Right Sidebar Rail */}
        <TitleRightRail
          ratingsSummary={media.ratingsSummary}
          trendingItems={media.similar}
        />
      </div>

      {/* Lazy-Loaded Approved Trailer Modal */}
      {media.trailerUrl && (
        <TrailerModal
          isOpen={trailerOpen}
          onClose={() => setTrailerOpen(false)}
          trailerUrl={media.trailerUrl}
          title={media.title}
        />
      )}
    </div>
  );
}
