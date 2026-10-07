import { db } from "@/lib/db";
import { getMediaById } from "@/modules/media/service";
import { validateZeroUrlText, sanitizeText } from "@/lib/sanitizer";

// Types
export interface WatchlistItem {
  mediaId: string;
  createdAt: string;
  media?: {
    id: string;
    title: string;
    type: string;
    posterUrl: string | null;
    rating: number | null;
    releaseDate: string | null;
    genres: string[];
  };
}

export interface UserRatingItem {
  id: string;
  mediaId: string;
  value: number; // 1 to 5
  updatedAt: string;
  media?: {
    id: string;
    title: string;
    posterUrl: string | null;
  };
}

export interface ReviewItem {
  id: string;
  userId: string;
  mediaId: string;
  body: string;
  status: "PUBLISHED" | "PENDING" | "REMOVED";
  createdAt: string;
  user?: {
    id: string;
    displayName: string | null;
  };
}

export interface TasteMemoryItem {
  id: string;
  userId: string;
  key: string;
  value: any;
  source: "EXPLICIT" | "INFERRED" | "BEHAVIORAL";
  confidence: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfileData {
  id: string;
  email: string;
  displayName: string | null;
  role: string;
  region: string | null;
  preferences: Record<string, any>;
  stats: {
    watchlistCount: number;
    ratingsCount: number;
    reviewsCount: number;
    memoryCount: number;
  };
  createdAt: string;
}

// In-Memory Fallback Store (Used when PostgreSQL is offline or for local isolated mock states)
interface MockStore {
  users: Map<string, any>;
  watchlist: Map<string, { userId: string; mediaId: string; createdAt: Date }>;
  ratings: Map<string, { id: string; userId: string; mediaId: string; value: number; updatedAt: Date }>;
  reviews: Map<string, ReviewItem>;
  memories: Map<string, TasteMemoryItem>;
  preferences: Map<string, { userId: string; key: string; value: any }>;
  reports: any[];
  suggestions: any[];
  searchEvents: any[];
  recEvents: any[];
}

const mockStore: MockStore = {
  users: new Map([
    [
      "mock-user-id",
      {
        id: "mock-user-id",
        email: "demo@watchpilot.org",
        displayName: "Demo Explorer",
        role: "USER",
        region: "IN",
        createdAt: new Date("2026-01-01T00:00:00Z"),
      },
    ],
  ]),
  watchlist: new Map(),
  ratings: new Map(),
  reviews: new Map(),
  memories: new Map([
    [
      "mem-1",
      {
        id: "mem-1",
        userId: "mock-user-id",
        key: "favorite_genres",
        value: ["Sci-Fi", "Anime", "Cyberpunk"],
        source: "EXPLICIT",
        confidence: 0.95,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    [
      "mem-2",
      {
        id: "mem-2",
        userId: "mock-user-id",
        key: "preferred_pacing",
        value: "fast-paced, high tension",
        source: "INFERRED",
        confidence: 0.82,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
  ]),
  preferences: new Map([
    ["mock-user-id:theme", { userId: "mock-user-id", key: "theme", value: "dark" }],
    ["mock-user-id:aiPersonalization", { userId: "mock-user-id", key: "aiPersonalization", value: true }],
  ]),
  reports: [],
  suggestions: [],
  searchEvents: [],
  recEvents: [],
};

// Seed initial watchlist / rating for mock-user-id for demo richness
mockStore.watchlist.set("mock-user-id:spirited-away", {
  userId: "mock-user-id",
  mediaId: "spirited-away",
  createdAt: new Date("2026-02-10T12:00:00Z"),
});
mockStore.watchlist.set("mock-user-id:blade-runner-2049", {
  userId: "mock-user-id",
  mediaId: "blade-runner-2049",
  createdAt: new Date("2026-02-12T14:30:00Z"),
});
mockStore.ratings.set("mock-user-id:spirited-away", {
  id: "rate-1",
  userId: "mock-user-id",
  mediaId: "spirited-away",
  value: 5,
  updatedAt: new Date("2026-02-10T12:05:00Z"),
});
mockStore.reviews.set("rev-1", {
  id: "rev-1",
  userId: "mock-user-id",
  mediaId: "spirited-away",
  body: "A timeless masterpiece of imaginative wonder and visual emotion. Studio Ghibli at their finest.",
  status: "PUBLISHED",
  createdAt: new Date("2026-02-10T12:10:00Z").toISOString(),
  user: {
    id: "mock-user-id",
    displayName: "Demo Explorer",
  },
});

// WATCHLIST SERVICES

export async function getWatchlist(userId: string): Promise<WatchlistItem[]> {
  try {
    const records = await db.watchlist.findMany({
      where: { userId },
      include: {
        media: {
          select: {
            id: true,
            title: true,
            type: true,
            posterUrl: true,
            rating: true,
            releaseDate: true,
            genres: { select: { genre: { select: { name: true } } } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return records.map((r) => ({
      mediaId: r.mediaId,
      createdAt: r.createdAt.toISOString(),
      media: r.media
        ? {
            id: r.media.id,
            title: r.media.title,
            type: r.media.type,
            posterUrl: r.media.posterUrl,
            rating: r.media.rating,
            releaseDate: r.media.releaseDate?.toISOString() ?? null,
            genres: r.media.genres.map((g) => g.genre.name),
          }
        : undefined,
    }));
  } catch {
    // In-memory fallback
    const items: WatchlistItem[] = [];
    for (const [key, entry] of mockStore.watchlist.entries()) {
      if (entry.userId === userId) {
        const media = await getMediaById(entry.mediaId);
        items.push({
          mediaId: entry.mediaId,
          createdAt: entry.createdAt.toISOString(),
          media: media
            ? {
                id: media.id,
                title: media.title,
                type: media.type,
                posterUrl: media.posterUrl,
                rating: media.rating,
                releaseDate: media.releaseDate ? new Date(media.releaseDate).toISOString() : null,
                genres: media.genres,
              }
            : undefined,
        });
      }
    }
    return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
}

export async function addToWatchlist(userId: string, mediaId: string): Promise<WatchlistItem> {
  try {
    const item = await db.watchlist.upsert({
      where: { userId_mediaId: { userId, mediaId } },
      create: { userId, mediaId },
      update: {},
    });
    return {
      mediaId: item.mediaId,
      createdAt: item.createdAt.toISOString(),
    };
  } catch {
    const key = `${userId}:${mediaId}`;
    if (!mockStore.watchlist.has(key)) {
      mockStore.watchlist.set(key, {
        userId,
        mediaId,
        createdAt: new Date(),
      });
    }
    const entry = mockStore.watchlist.get(key)!;
    return {
      mediaId: entry.mediaId,
      createdAt: entry.createdAt.toISOString(),
    };
  }
}

export async function removeFromWatchlist(userId: string, mediaId: string): Promise<boolean> {
  try {
    await db.watchlist.delete({
      where: { userId_mediaId: { userId, mediaId } },
    });
    return true;
  } catch {
    const key = `${userId}:${mediaId}`;
    return mockStore.watchlist.delete(key);
  }
}

export async function isInWatchlist(userId: string, mediaId: string): Promise<boolean> {
  try {
    const item = await db.watchlist.findUnique({
      where: { userId_mediaId: { userId, mediaId } },
    });
    return !!item;
  } catch {
    const key = `${userId}:${mediaId}`;
    return mockStore.watchlist.has(key);
  }
}

// RATINGS SERVICES (Strict 1 - 5 whole integer)

export async function rateMedia(userId: string, mediaId: string, value: number): Promise<UserRatingItem> {
  if (!Number.isInteger(value) || value < 1 || value > 5) {
    throw new Error("Rating value must be an integer between 1 and 5.");
  }

  try {
    const rating = await db.rating.upsert({
      where: { userId_mediaId: { userId, mediaId } },
      create: { userId, mediaId, value },
      update: { value },
    });
    return {
      id: rating.id,
      mediaId: rating.mediaId,
      value: rating.value,
      updatedAt: rating.updatedAt.toISOString(),
    };
  } catch {
    const key = `${userId}:${mediaId}`;
    const now = new Date();
    const existing = mockStore.ratings.get(key);
    const id = existing ? existing.id : `rate-${Date.now()}`;
    const record = { id, userId, mediaId, value, updatedAt: now };
    mockStore.ratings.set(key, record);
    return {
      id,
      mediaId,
      value,
      updatedAt: now.toISOString(),
    };
  }
}

export async function getUserRatingForMedia(userId: string, mediaId: string): Promise<number | null> {
  try {
    const rating = await db.rating.findUnique({
      where: { userId_mediaId: { userId, mediaId } },
    });
    return rating ? rating.value : null;
  } catch {
    const key = `${userId}:${mediaId}`;
    const item = mockStore.ratings.get(key);
    return item ? item.value : null;
  }
}

export async function getUserRatings(userId: string): Promise<UserRatingItem[]> {
  try {
    const ratings = await db.rating.findMany({
      where: { userId },
      include: {
        media: {
          select: { id: true, title: true, posterUrl: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    });
    return ratings.map((r) => ({
      id: r.id,
      mediaId: r.mediaId,
      value: r.value,
      updatedAt: r.updatedAt.toISOString(),
      media: r.media ? { id: r.media.id, title: r.media.title, posterUrl: r.media.posterUrl } : undefined,
    }));
  } catch {
    const items: UserRatingItem[] = [];
    for (const [_, entry] of mockStore.ratings.entries()) {
      if (entry.userId === userId) {
        const media = await getMediaById(entry.mediaId);
        items.push({
          id: entry.id,
          mediaId: entry.mediaId,
          value: entry.value,
          updatedAt: entry.updatedAt.toISOString(),
          media: media ? { id: media.id, title: media.title, posterUrl: media.posterUrl } : undefined,
        });
      }
    }
    return items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }
}

export async function deleteRating(userId: string, mediaId: string): Promise<boolean> {
  try {
    await db.rating.delete({
      where: { userId_mediaId: { userId, mediaId } },
    });
    return true;
  } catch {
    const key = `${userId}:${mediaId}`;
    return mockStore.ratings.delete(key);
  }
}

// REVIEWS SERVICES (Zero-URL policy strictly enforced)

export async function getMediaReviews(mediaId: string): Promise<ReviewItem[]> {
  try {
    const reviews = await db.review.findMany({
      where: { mediaId, status: "PUBLISHED" },
      include: {
        user: { select: { id: true, displayName: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return reviews.map((r) => ({
      id: r.id,
      userId: r.userId,
      mediaId: r.mediaId,
      body: r.body,
      status: r.status as any,
      createdAt: r.createdAt.toISOString(),
      user: r.user ? { id: r.user.id, displayName: r.user.displayName } : undefined,
    }));
  } catch {
    const list: ReviewItem[] = [];
    for (const [_, r] of mockStore.reviews.entries()) {
      if (r.mediaId === mediaId && r.status === "PUBLISHED") {
        list.push(r);
      }
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
}

export async function getUserReviews(userId: string): Promise<ReviewItem[]> {
  try {
    const reviews = await db.review.findMany({
      where: { userId },
      include: {
        user: { select: { id: true, displayName: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return reviews.map((r) => ({
      id: r.id,
      userId: r.userId,
      mediaId: r.mediaId,
      body: r.body,
      status: r.status as any,
      createdAt: r.createdAt.toISOString(),
      user: r.user ? { id: r.user.id, displayName: r.user.displayName } : undefined,
    }));
  } catch {
    const list: ReviewItem[] = [];
    for (const [_, r] of mockStore.reviews.entries()) {
      if (r.userId === userId) {
        list.push(r);
      }
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }
}

export async function createReview(userId: string, mediaId: string, bodyText: string): Promise<ReviewItem> {
  const sanitized = sanitizeText(bodyText);
  const validation = validateZeroUrlText(sanitized, "Review");
  if (!validation.isValid) {
    throw new Error(validation.error);
  }

  if (sanitized.length < 5 || sanitized.length > 2000) {
    throw new Error("Review must be between 5 and 2000 characters.");
  }

  try {
    const review = await db.review.create({
      data: {
        userId,
        mediaId,
        body: sanitized,
        status: "PUBLISHED",
      },
      include: {
        user: { select: { id: true, displayName: true } },
      },
    });
    return {
      id: review.id,
      userId: review.userId,
      mediaId: review.mediaId,
      body: review.body,
      status: review.status as any,
      createdAt: review.createdAt.toISOString(),
      user: review.user ? { id: review.user.id, displayName: review.user.displayName } : undefined,
    };
  } catch {
    const id = `rev-${Date.now()}`;
    const user = mockStore.users.get(userId) || { id: userId, displayName: "Community Member" };
    const item: ReviewItem = {
      id,
      userId,
      mediaId,
      body: sanitized,
      status: "PUBLISHED",
      createdAt: new Date().toISOString(),
      user: {
        id: user.id,
        displayName: user.displayName,
      },
    };
    mockStore.reviews.set(id, item);
    return item;
  }
}

export async function deleteReview(userId: string, reviewId: string): Promise<boolean> {
  try {
    const review = await db.review.findUnique({ where: { id: reviewId } });
    if (!review || review.userId !== userId) return false;
    await db.review.delete({ where: { id: reviewId } });
    return true;
  } catch {
    const item = mockStore.reviews.get(reviewId);
    if (!item || item.userId !== userId) return false;
    return mockStore.reviews.delete(reviewId);
  }
}

// USER PROFILE & PREFERENCES

export async function getUserProfile(userId: string): Promise<UserProfileData | null> {
  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      include: {
        preferences: true,
        _count: {
          select: {
            watchlist: true,
            ratings: true,
            reviews: true,
            memories: true,
          },
        },
      },
    });

    if (!user) return null;

    const prefs: Record<string, any> = {};
    for (const p of user.preferences) {
      prefs[p.key] = p.value;
    }

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      region: user.region,
      preferences: prefs,
      stats: {
        watchlistCount: user._count.watchlist,
        ratingsCount: user._count.ratings,
        reviewsCount: user._count.reviews,
        memoryCount: user._count.memories,
      },
      createdAt: user.createdAt.toISOString(),
    };
  } catch {
    const user = mockStore.users.get(userId) || {
      id: userId,
      email: "user@watchpilot.org",
      displayName: "WatchPilot Member",
      role: "USER",
      region: "IN",
      createdAt: new Date("2026-01-01T00:00:00Z"),
    };

    let watchlistCount = 0;
    for (const [_, w] of mockStore.watchlist) if (w.userId === userId) watchlistCount++;

    let ratingsCount = 0;
    for (const [_, r] of mockStore.ratings) if (r.userId === userId) ratingsCount++;

    let reviewsCount = 0;
    for (const [_, rv] of mockStore.reviews) if (rv.userId === userId) reviewsCount++;

    let memoryCount = 0;
    for (const [_, m] of mockStore.memories) if (m.userId === userId) memoryCount++;

    const prefs: Record<string, any> = {};
    for (const [key, p] of mockStore.preferences) {
      if (p.userId === userId) {
        prefs[p.key] = p.value;
      }
    }

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      region: user.region,
      preferences: prefs,
      stats: {
        watchlistCount,
        ratingsCount,
        reviewsCount,
        memoryCount,
      },
      createdAt: user.createdAt.toISOString(),
    };
  }
}

export async function updateUserProfile(
  userId: string,
  data: { displayName?: string; region?: string; preferences?: Record<string, any> }
): Promise<UserProfileData | null> {
  try {
    const updateData: any = {};
    if (data.displayName !== undefined) updateData.displayName = sanitizeText(data.displayName);
    if (data.region !== undefined) updateData.region = data.region.toUpperCase();

    if (Object.keys(updateData).length > 0) {
      await db.user.update({
        where: { id: userId },
        data: updateData,
      });
    }

    if (data.preferences) {
      for (const [key, value] of Object.entries(data.preferences)) {
        await db.userPreference.upsert({
          where: { userId_key: { userId, key } },
          create: { userId, key, value },
          update: { value },
        });
      }
    }

    return getUserProfile(userId);
  } catch {
    let user = mockStore.users.get(userId);
    if (!user) {
      user = {
        id: userId,
        email: "user@watchpilot.org",
        displayName: "WatchPilot Member",
        role: "USER",
        region: "IN",
        createdAt: new Date(),
      };
      mockStore.users.set(userId, user);
    }

    if (data.displayName !== undefined) user.displayName = sanitizeText(data.displayName);
    if (data.region !== undefined) user.region = data.region.toUpperCase();

    if (data.preferences) {
      for (const [key, value] of Object.entries(data.preferences)) {
        mockStore.preferences.set(`${userId}:${key}`, { userId, key, value });
      }
    }

    return getUserProfile(userId);
  }
}

// AI MEMORY MANAGEMENT

export async function getUserMemories(userId: string): Promise<TasteMemoryItem[]> {
  try {
    const items = await db.memoryItem.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    });
    return items.map((m) => ({
      id: m.id,
      userId: m.userId,
      key: m.key,
      value: m.value,
      source: m.source as any,
      confidence: m.confidence,
      createdAt: m.createdAt.toISOString(),
      updatedAt: m.updatedAt.toISOString(),
    }));
  } catch {
    const list: TasteMemoryItem[] = [];
    for (const [_, m] of mockStore.memories) {
      if (m.userId === userId) {
        list.push(m);
      }
    }
    return list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }
}

export async function deleteMemory(userId: string, memoryId: string): Promise<boolean> {
  try {
    const mem = await db.memoryItem.findUnique({ where: { id: memoryId } });
    if (!mem || mem.userId !== userId) return false;
    await db.memoryItem.delete({ where: { id: memoryId } });
    return true;
  } catch {
    const mem = mockStore.memories.get(memoryId);
    if (!mem || mem.userId !== userId) return false;
    return mockStore.memories.delete(memoryId);
  }
}

export async function clearUserMemories(userId: string): Promise<number> {
  try {
    const result = await db.memoryItem.deleteMany({ where: { userId } });
    return result.count;
  } catch {
    let count = 0;
    for (const [id, m] of mockStore.memories) {
      if (m.userId === userId) {
        mockStore.memories.delete(id);
        count++;
      }
    }
    return count;
  }
}

// EXPORT USER DATA (Machine-readable JSON)

export async function exportUserData(userId: string): Promise<Record<string, any>> {
  const profile = await getUserProfile(userId);
  const watchlist = await getWatchlist(userId);
  const ratings = await getUserRatings(userId);
  const reviews = await getUserReviews(userId);
  const memories = await getUserMemories(userId);

  return {
    exportVersion: "1.0",
    exportDate: new Date().toISOString(),
    profile: profile || { id: userId },
    watchlist,
    ratings,
    reviews,
    memories,
    compliance: {
      lawfulPlatform: "WatchPilot",
      dataSubjectRight: "GDPR Article 20 / CCPA Right to Portability",
    },
  };
}

// DELETE USER ACCOUNT (Cascade & SetNull disassociation)

export async function deleteUserAccount(userId: string): Promise<boolean> {
  try {
    // Disassociate telemetry & reports
    await db.searchEvent.updateMany({
      where: { userId },
      data: { userId: null },
    });
    await db.recommendationEvent.updateMany({
      where: { userId },
      data: { userId: null },
    });
    await db.contentReport.updateMany({
      where: { reporterId: userId },
      data: { reporterId: null },
    });

    // Delete user cascades: Watchlist, Rating, Review, MemoryItem, UserPreference
    await db.user.delete({
      where: { id: userId },
    });
    return true;
  } catch {
    // In-memory cleanup
    mockStore.users.delete(userId);

    for (const [key, w] of mockStore.watchlist) {
      if (w.userId === userId) mockStore.watchlist.delete(key);
    }
    for (const [key, r] of mockStore.ratings) {
      if (r.userId === userId) mockStore.ratings.delete(key);
    }
    for (const [id, rv] of mockStore.reviews) {
      if (rv.userId === userId) mockStore.reviews.delete(id);
    }
    for (const [id, m] of mockStore.memories) {
      if (m.userId === userId) mockStore.memories.delete(id);
    }
    for (const [key, p] of mockStore.preferences) {
      if (p.userId === userId) mockStore.preferences.delete(key);
    }
    for (const evt of mockStore.searchEvents) {
      if (evt.userId === userId) evt.userId = null;
    }
    for (const evt of mockStore.recEvents) {
      if (evt.userId === userId) evt.userId = null;
    }
    for (const rep of mockStore.reports) {
      if (rep.reporterId === userId) rep.reporterId = null;
    }
    return true;
  }
}

// TITLE SUGGESTIONS (Zero-URL policy, text-only community submissions)

const suggestionRateLimitMap = new Map<string, number[]>();

export async function submitTitleSuggestion(data: {
  title: string;
  year?: number;
  type?: string;
  reason?: string;
  submitterEmail?: string;
  ip?: string;
}): Promise<{ success: boolean; message: string }> {
  // Rate limiter: Max 5 suggestions per hour per IP/identifier
  const key = data.ip || data.submitterEmail || "anon";
  const now = Date.now();
  const oneHour = 60 * 60 * 1000;
  const history = suggestionRateLimitMap.get(key) || [];
  const recent = history.filter((t) => now - t < oneHour);

  const isLocalDev = process.env.NODE_ENV !== "production" && (key === "127.0.0.1" || key === "::1");
  if (!isLocalDev && recent.length >= 5) {
    throw new Error("Rate limit exceeded: You can suggest up to 5 titles per hour.");
  }


  // Zero-URL check
  const titleValidation = validateZeroUrlText(data.title, "Title");
  if (!titleValidation.isValid) throw new Error(titleValidation.error);

  if (data.reason) {
    const reasonValidation = validateZeroUrlText(data.reason, "Reason");
    if (!reasonValidation.isValid) throw new Error(reasonValidation.error);
  }

  const cleanTitle = sanitizeText(data.title);
  if (cleanTitle.length < 2 || cleanTitle.length > 200) {
    throw new Error("Title must be between 2 and 200 characters.");
  }

  const submission = {
    id: `sug-${now}-${Math.random().toString(36).substring(2, 6)}`,
    title: cleanTitle,
    year: data.year,
    type: data.type || "MOVIE",
    reason: data.reason ? sanitizeText(data.reason) : null,
    submitterEmail: data.submitterEmail,
    createdAt: new Date().toISOString(),
    status: "PENDING_CATALOG_REVIEW",
  };

  mockStore.suggestions.push(submission);
  recent.push(now);
  suggestionRateLimitMap.set(key, recent);

  return {
    success: true,
    message: "Thank you for your title suggestion! Our editorial team reviews submissions weekly.",
  };
}

// CONTENT REPORTS

export async function submitContentReport(data: {
  targetType: "REVIEW" | "MEDIA" | "OTHER";
  targetId: string;
  reason: string;
  reporterId?: string;
}): Promise<{ id: string; status: string }> {
  const cleanReason = sanitizeText(data.reason);
  if (cleanReason.length < 5 || cleanReason.length > 1000) {
    throw new Error("Report reason must be between 5 and 1000 characters.");
  }

  try {
    const report = await db.contentReport.create({
      data: {
        targetType: data.targetType,
        targetId: data.targetId,
        reason: cleanReason,
        reporterId: data.reporterId || null,
        status: "OPEN",
      },
    });
    return { id: report.id, status: report.status };
  } catch {
    const id = `rep-${Date.now()}`;
    const report = {
      id,
      targetType: data.targetType,
      targetId: data.targetId,
      reason: cleanReason,
      reporterId: data.reporterId || null,
      status: "OPEN",
      createdAt: new Date().toISOString(),
    };
    mockStore.reports.push(report);
    return { id, status: "OPEN" };
  }
}

// TELEMETRY EVENTS (Search & Recommendation)

export async function trackSearchEvent(data: {
  userId?: string;
  sessionId: string;
  query: string;
  filters?: any;
  resultCount: number;
}): Promise<void> {
  try {
    await db.searchEvent.create({
      data: {
        userId: data.userId || null,
        sessionId: data.sessionId,
        query: data.query,
        filters: data.filters || {},
        resultCount: data.resultCount,
      },
    });
  } catch {
    mockStore.searchEvents.push({
      ...data,
      id: `se-${Date.now()}`,
      createdAt: new Date(),
    });
  }
}

export async function trackRecommendationEvent(data: {
  userId?: string;
  sessionId: string;
  mediaId: string;
  action: string;
  intent?: any;
  fitScore?: number;
}): Promise<void> {
  try {
    await db.recommendationEvent.create({
      data: {
        userId: data.userId || null,
        sessionId: data.sessionId,
        mediaId: data.mediaId,
        action: data.action,
        intent: data.intent || {},
        fitScore: data.fitScore || null,
      },
    });
  } catch {
    mockStore.recEvents.push({
      ...data,
      id: `re-${Date.now()}`,
      createdAt: new Date(),
    });
  }
}
