import { cache } from "./cache";
import { logger } from "./logger";

/**
 * Targeted cache invalidation helpers.
 * Failures are logged and never break an already-succeeded DB mutation.
 */
export async function invalidateMediaCache(mediaId?: string): Promise<void> {
  try {
    const tasks: Promise<unknown>[] = [
      cache.del("media:counts"),
      cache.delPattern("media:hero:*"),
      cache.delPattern("media:list:*"),
      cache.delPattern("taxonomies:*"),
      cache.delPattern("search:*"),
      cache.delPattern("suggest:*"),
    ];

    if (mediaId) {
      tasks.push(
        cache.del(`media:item:${mediaId}`),
        cache.delPattern(`media:detail:${mediaId}:*`)
      );
    } else {
      tasks.push(cache.delPattern("media:item:*"), cache.delPattern("media:detail:*"));
    }

    await Promise.all(tasks);
  } catch (err) {
    logger.warn("Failed to invalidate media cache", { mediaId }, err);
  }
}

export async function invalidateHomepageCache(): Promise<void> {
  try {
    await Promise.all([
      cache.del("media:counts"),
      cache.delPattern("media:hero:*"),
      cache.delPattern("media:list:*"),
    ]);
  } catch (err) {
    logger.warn("Failed to invalidate homepage cache", {}, err);
  }
}

export async function invalidateTaxonomyCache(): Promise<void> {
  try {
    await Promise.all([
      cache.delPattern("taxonomies:*"),
      cache.delPattern("media:list:*"),
    ]);
  } catch (err) {
    logger.warn("Failed to invalidate taxonomy cache", {}, err);
  }
}

export async function invalidateUserRecommendationCache(userId: string): Promise<void> {
  if (!userId) return;
  try {
    await Promise.all([
      cache.del(`user:rec:pref:${userId}`),
      cache.delPattern(`user:rec:*:${userId}`),
    ]);
  } catch (err) {
    logger.warn("Failed to invalidate user recommendation cache", { userId }, err);
  }
}
