import { describe, it, expect } from "vitest";
import { rateMedia, getUserRatingForMedia, deleteRating } from "@/modules/user/service";

describe("Rating Bounds & Whole Integer Validation", () => {
  const testUserId = "test-rating-user";
  const testMediaId = "spirited-away";

  it("accepts valid whole integer ratings from 1 to 5", async () => {
    for (let stars = 1; stars <= 5; stars++) {
      const res = await rateMedia(testUserId, testMediaId, stars);
      expect(res.value).toBe(stars);
      expect(res.mediaId).toBe(testMediaId);

      const saved = await getUserRatingForMedia(testUserId, testMediaId);
      expect(saved).toBe(stars);
    }
  });

  it("strictly rejects ratings below 1", async () => {
    await expect(rateMedia(testUserId, testMediaId, 0)).rejects.toThrow(
      "Rating value must be an integer between 1 and 5."
    );
    await expect(rateMedia(testUserId, testMediaId, -1)).rejects.toThrow(
      "Rating value must be an integer between 1 and 5."
    );
    await expect(rateMedia(testUserId, testMediaId, -5)).rejects.toThrow(
      "Rating value must be an integer between 1 and 5."
    );
  });

  it("strictly rejects ratings above 5", async () => {
    await expect(rateMedia(testUserId, testMediaId, 6)).rejects.toThrow(
      "Rating value must be an integer between 1 and 5."
    );
    await expect(rateMedia(testUserId, testMediaId, 10)).rejects.toThrow(
      "Rating value must be an integer between 1 and 5."
    );
    await expect(rateMedia(testUserId, testMediaId, 100)).rejects.toThrow(
      "Rating value must be an integer between 1 and 5."
    );
  });

  it("strictly rejects decimal / fractional star ratings", async () => {
    await expect(rateMedia(testUserId, testMediaId, 3.5)).rejects.toThrow(
      "Rating value must be an integer between 1 and 5."
    );
    await expect(rateMedia(testUserId, testMediaId, 4.9)).rejects.toThrow(
      "Rating value must be an integer between 1 and 5."
    );
    await expect(rateMedia(testUserId, testMediaId, 1.1)).rejects.toThrow(
      "Rating value must be an integer between 1 and 5."
    );
  });

  it("allows removing a user rating", async () => {
    await rateMedia(testUserId, testMediaId, 4);
    expect(await getUserRatingForMedia(testUserId, testMediaId)).toBe(4);

    const deleted = await deleteRating(testUserId, testMediaId);
    expect(deleted).toBe(true);

    const after = await getUserRatingForMedia(testUserId, testMediaId);
    expect(after).toBeNull();
  });
});
