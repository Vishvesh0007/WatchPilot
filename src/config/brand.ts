/**
 * Single source of truth for brand identity, copy, and legal contact details.
 * No brand strings should be hardcoded elsewhere in the application.
 */
export const brand = {
  name: "WatchPilot",
  tagline: "Stop scrolling. Start watching.",
  baseUrl: process.env.NEXT_PUBLIC_APP_URL || "https://watchpilot.example",
  description:
    "A personalized movie and anime discovery platform that connects you to legal streaming and watch destinations in under 60 seconds.",
  contactEmail: "contact@watchpilot.example",
  takedownEmail: "takedown@watchpilot.example",
  copyrightYear: 2026,
  attribution: {
    notice:
      "WatchPilot is an independent discovery platform. We do not host, stream, or distribute video content. Watch links direct to verified, licensed third-party providers.",
    metadataNotice:
      "Movie & series metadata powered by verified external catalog adapters.",
  },
  links: {
    terms: "/terms",
    privacy: "/privacy",
    takedown: "/takedown",
    suggest: "/suggest",
  },
} as const;

export type Brand = typeof brand;
