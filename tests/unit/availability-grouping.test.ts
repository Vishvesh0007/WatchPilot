import { describe, it, expect } from "vitest";
import { groupAvailability, formatCheckedTime } from "@/adapters/availability/grouping";
import { AvailabilityItem } from "@/adapters/availability/interface";

describe("Availability Grouping & Stale Folding", () => {
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const twentyHoursAgo = new Date(now.getTime() - 20 * 60 * 60 * 1000);
  const fiftyHoursAgo = new Date(now.getTime() - 50 * 60 * 60 * 1000); // > 48h (Stale)
  const threeDaysAgo = new Date(now.getTime() - 72 * 60 * 60 * 1000); // > 48h (Stale)

  const sampleItems: AvailabilityItem[] = [
    {
      id: "rent-1",
      provider: "Apple TV",
      type: "RENT",
      region: "IN",
      url: "https://tv.apple.com/us/movie/spirited-away",
      price: 120,
      currency: "INR",
      lastCheckedAt: oneHourAgo,
      source: "tmdb",
    },
    {
      id: "sub-1",
      provider: "Netflix",
      type: "SUBSCRIPTION",
      region: "IN",
      url: "https://www.netflix.com/title/60023642",
      lastCheckedAt: twentyHoursAgo,
      source: "tmdb",
    },
    {
      id: "free-1",
      provider: "JioCinema",
      type: "FREE",
      region: "IN",
      url: "https://www.jiocinema.com/movies/sample",
      lastCheckedAt: oneHourAgo,
      source: "tmdb",
    },
    {
      id: "buy-1",
      provider: "Google Play",
      type: "BUY",
      region: "IN",
      url: "https://play.google.com/store/movies/details/sample",
      price: 490,
      currency: "INR",
      lastCheckedAt: oneHourAgo,
      source: "tmdb",
    },
    {
      id: "stale-sub",
      provider: "Prime Video",
      type: "SUBSCRIPTION",
      region: "IN",
      url: "https://www.primevideo.com/detail/sample",
      lastCheckedAt: fiftyHoursAgo, // STALE!
      source: "tmdb",
    },
    {
      id: "stale-rent",
      provider: "YouTube",
      type: "RENT",
      region: "IN",
      url: "https://youtube.com/watch?v=sample",
      lastCheckedAt: threeDaysAgo, // STALE!
      source: "tmdb",
    },
  ];

  it("organizes items into canonical groups: Subscription -> Free/Ads -> Rent -> Buy", () => {
    const grouped = groupAvailability(sampleItems);

    // Active subscription (Netflix)
    expect(grouped.subscription).toHaveLength(1);
    expect(grouped.subscription[0].provider).toBe("Netflix");

    // Active free/ads (JioCinema)
    expect(grouped.freeAds).toHaveLength(1);
    expect(grouped.freeAds[0].provider).toBe("JioCinema");

    // Active rent (Apple TV)
    expect(grouped.rent).toHaveLength(1);
    expect(grouped.rent[0].provider).toBe("Apple TV");

    // Active buy (Google Play)
    expect(grouped.buy).toHaveLength(1);
    expect(grouped.buy[0].provider).toBe("Google Play");
  });

  it("folds rows older than 48 hours into staleItems / outdated", () => {
    const grouped = groupAvailability(sampleItems);

    expect(grouped.hasStale).toBe(true);
    expect(grouped.outdated).toHaveLength(2);
    expect(grouped.staleItems).toHaveLength(2);

    const staleProviders = grouped.outdated.map((i) => i.provider);
    expect(staleProviders).toContain("Prime Video");
    expect(staleProviders).toContain("YouTube");

    // Prime Video must NOT appear in the fresh subscription group
    expect(grouped.subscription.find((i) => i.provider === "Prime Video")).toBeUndefined();
  });

  it("returns hasStale false when all items are fresh", () => {
    const freshOnly = sampleItems.filter((i) => !i.id?.startsWith("stale"));
    const grouped = groupAvailability(freshOnly);

    expect(grouped.hasStale).toBe(false);
    expect(grouped.outdated).toHaveLength(0);
    expect(grouped.staleItems).toHaveLength(0);
  });

  describe("formatCheckedTime Helper", () => {
    it("formats recent timestamps (<1 hour)", () => {
      const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);
      expect(formatCheckedTime(fiveMinsAgo)).toBe("Checked 5 m ago");

      const justNow = new Date();
      expect(formatCheckedTime(justNow)).toBe("Checked just now");
    });

    it("formats hour differences (<24 hours)", () => {
      const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000);
      expect(formatCheckedTime(threeHoursAgo)).toBe("Checked 3 h ago");
    });

    it("formats day differences (>=24 hours)", () => {
      const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
      expect(formatCheckedTime(twoDaysAgo)).toBe("Checked 2 d ago");
    });
  });
});
