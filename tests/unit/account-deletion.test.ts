import { describe, it, expect } from "vitest";
import {
  addToWatchlist,
  getWatchlist,
  rateMedia,
  getUserRatings,
  createReview,
  getUserReviews,
  exportUserData,
  deleteUserAccount,
  getUserMemories,
} from "@/modules/user/service";

describe("User Data Portability & Account Deletion (GDPR/CCPA)", () => {
  const userId = `user-gdpr-${Date.now()}`;
  const mediaId = "spirited-away";

  it("exports a complete, machine-readable JSON structure with all personal data", async () => {
    // 1. Seed user activity
    await addToWatchlist(userId, mediaId);
    await rateMedia(userId, mediaId, 5);
    await createReview(userId, mediaId, "Sensational storytelling and breathtaking worldbuilding.");

    // 2. Export
    const exportResult = await exportUserData(userId);

    expect(exportResult.exportVersion).toBe("1.0");
    expect(exportResult.exportDate).toBeDefined();
    expect(exportResult.compliance?.lawfulPlatform).toBe("WatchPilot");

    // Profile data present
    expect(exportResult.profile).toBeDefined();

    // Watchlist data present
    expect(Array.isArray(exportResult.watchlist)).toBe(true);
    expect(exportResult.watchlist.some((item: any) => item.mediaId === mediaId)).toBe(true);

    // Ratings present
    expect(Array.isArray(exportResult.ratings)).toBe(true);
    expect(exportResult.ratings.some((r: any) => r.mediaId === mediaId && r.value === 5)).toBe(true);

    // Reviews present
    expect(Array.isArray(exportResult.reviews)).toBe(true);
    expect(exportResult.reviews.some((rv: any) => rv.body.includes("Sensational storytelling"))).toBe(true);

    // Memories field present
    expect(Array.isArray(exportResult.memories)).toBe(true);
  });

  it("permanently purges user data upon account deletion", async () => {
    // Confirm data exists prior to deletion
    const watchlistBefore = await getWatchlist(userId);
    expect(watchlistBefore.length).toBeGreaterThan(0);

    const ratingsBefore = await getUserRatings(userId);
    expect(ratingsBefore.length).toBeGreaterThan(0);

    // Execute deletion
    const deleted = await deleteUserAccount(userId);
    expect(deleted).toBe(true);

    // Verify all personal records were cascaded / wiped
    const watchlistAfter = await getWatchlist(userId);
    expect(watchlistAfter.length).toBe(0);

    const ratingsAfter = await getUserRatings(userId);
    expect(ratingsAfter.length).toBe(0);

    const reviewsAfter = await getUserReviews(userId);
    expect(reviewsAfter.length).toBe(0);

    const memoriesAfter = await getUserMemories(userId);
    expect(memoriesAfter.length).toBe(0);
  });
});
