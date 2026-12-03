import { z } from "zod";
import { MediaTypeSchema } from "@/adapters/metadata/interface";
import { isBlockedOrShortenerHost } from "@/adapters/availability/validator";

const BTIH_INFO_HASH_REGEX = /^urn:btih:([a-f0-9]{40}|[a-z2-7]{32})$/i;
const BTMH_INFO_HASH_REGEX = /^urn:btmh:1220[a-f0-9]{64}$/i;
const ALLOWED_TRACKER_PROTOCOLS = new Set(["http:", "https:", "udp:", "wss:"]);

export function isMovieType(type: string): boolean {
  return type === "MOVIE";
}

export function normalizeOptionalLinkInput(
  value: string | null | undefined
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function isIpOrLocalhost(hostname: string): boolean {
  const norm = hostname.toLowerCase().replace(/\.$/, "");
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(norm) || norm.includes(":") || norm === "localhost";
}

export interface LinkValidationResult {
  isValid: boolean;
  normalizedValue: string | null | undefined;
  reason?: string;
}

/**
 * Validates an optional movie external HTTPS download URL against protocol,
 * shortener, IP/localhost, and BlockedDomain rules.
 */
export async function validateDownloadLink(
  input: string | null | undefined
): Promise<LinkValidationResult> {
  const normalized = normalizeOptionalLinkInput(input);
  if (normalized === undefined || normalized === null) {
    return { isValid: true, normalizedValue: normalized };
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return {
      isValid: false,
      normalizedValue: null,
      reason: "Download Link must be a valid HTTPS URL (e.g. https://distributor.example/movie.mp4).",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      isValid: false,
      normalizedValue: null,
      reason: "Download Link must strictly use HTTPS.",
    };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (isIpOrLocalhost(hostname)) {
    return {
      isValid: false,
      normalizedValue: null,
      reason: "IP addresses and localhost are not permitted for Download Link.",
    };
  }

  const hostCheck = await isBlockedOrShortenerHost(hostname, parsed.pathname);
  if (hostCheck.blocked) {
    return {
      isValid: false,
      normalizedValue: null,
      reason: hostCheck.reason,
    };
  }

  return {
    isValid: true,
    normalizedValue: parsed.toString(),
  };
}

/**
 * Validates an optional movie torrent link: either an authorized HTTPS `.torrent`
 * URL or a well-formed BitTorrent `magnet:?` URI.
 */
export async function validateTorrentLink(
  input: string | null | undefined
): Promise<LinkValidationResult> {
  const normalized = normalizeOptionalLinkInput(input);
  if (normalized === undefined || normalized === null) {
    return { isValid: true, normalizedValue: normalized };
  }

  const lower = normalized.toLowerCase();
  if (lower.startsWith("magnet:")) {
    if (!lower.startsWith("magnet:?")) {
      return {
        isValid: false,
        normalizedValue: null,
        reason: "Malformed magnet link. Magnet links must begin with 'magnet:?'.",
      };
    }

    const query = normalized.slice("magnet:?".length);
    if (!query) {
      return {
        isValid: false,
        normalizedValue: null,
        reason: "Malformed magnet link. Query parameters are required.",
      };
    }

    const params = new URLSearchParams(query);
    const exactTopics = params.getAll("xt");
    const hasValidInfoHash = exactTopics.some(
      (xt) => BTIH_INFO_HASH_REGEX.test(xt.trim()) || BTMH_INFO_HASH_REGEX.test(xt.trim())
    );

    if (!hasValidInfoHash) {
      return {
        isValid: false,
        normalizedValue: null,
        reason:
          "Malformed magnet link. Must include a valid 'xt=urn:btih:<hash>' or 'xt=urn:btmh:<hash>' parameter.",
      };
    }

    for (const tracker of params.getAll("tr")) {
      let trackerUrl: URL;
      try {
        trackerUrl = new URL(tracker.trim());
      } catch {
        return {
          isValid: false,
          normalizedValue: null,
          reason: "Magnet link contains a malformed tracker ('tr') URL.",
        };
      }

      if (!ALLOWED_TRACKER_PROTOCOLS.has(trackerUrl.protocol)) {
        return {
          isValid: false,
          normalizedValue: null,
          reason: `Magnet tracker protocol '${trackerUrl.protocol}' is not permitted.`,
        };
      }

      const trackerHost = trackerUrl.hostname.toLowerCase().replace(/\.$/, "");
      if (isIpOrLocalhost(trackerHost)) {
        return {
          isValid: false,
          normalizedValue: null,
          reason: "Magnet link tracker cannot target IP addresses or localhost.",
        };
      }

      const hostCheck = await isBlockedOrShortenerHost(trackerHost, trackerUrl.pathname);
      if (hostCheck.blocked) {
        return {
          isValid: false,
          normalizedValue: null,
          reason: hostCheck.reason,
        };
      }
    }

    return {
      isValid: true,
      normalizedValue: normalized,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return {
      isValid: false,
      normalizedValue: null,
      reason: "Torrent Link must be a valid HTTPS .torrent URL or a valid magnet link.",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      isValid: false,
      normalizedValue: null,
      reason: "Torrent URLs must strictly use HTTPS (or provide a valid magnet:? link).",
    };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (isIpOrLocalhost(hostname)) {
    return {
      isValid: false,
      normalizedValue: null,
      reason: "IP addresses and localhost are not permitted for Torrent Link.",
    };
  }

  if (!parsed.pathname.toLowerCase().endsWith(".torrent")) {
    return {
      isValid: false,
      normalizedValue: null,
      reason: "HTTPS Torrent Link must point to a .torrent file URL (or provide a magnet:? link).",
    };
  }

  const hostCheck = await isBlockedOrShortenerHost(hostname, parsed.pathname);
  if (hostCheck.blocked) {
    return {
      isValid: false,
      normalizedValue: null,
      reason: hostCheck.reason,
    };
  }

  return {
    isValid: true,
    normalizedValue: parsed.toString(),
  };
}

export interface MovieDistributionValidationSuccess {
  isValid: true;
  watchNowLink: string | null | undefined;
  downloadLink: string | null | undefined;
  torrentLink: string | null | undefined;
}

export interface MovieDistributionValidationError {
  isValid: false;
  field: "watchNowLink" | "downloadLink" | "torrentLink" | "type";
  code: "INVALID_MEDIA_TYPE" | "VALIDATION_FAILED";
  message: string;
}

/**
 * Validates an optional unrestricted Watch Now URL.
 * Accepts any valid external HTTP or HTTPS URL from any domain without
 * ProviderDomain allowlisting, preserving the complete submitted URL.
 */
export async function validateWatchNowLink(
  input: string | null | undefined
): Promise<LinkValidationResult> {
  const normalized = normalizeOptionalLinkInput(input);
  if (normalized === undefined || normalized === null) {
    return { isValid: true, normalizedValue: normalized };
  }

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return {
      isValid: false,
      normalizedValue: null,
      reason: "Watch Now Link must be a valid HTTP or HTTPS URL.",
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      isValid: false,
      normalizedValue: null,
      reason: "Watch Now Link must use HTTP or HTTPS protocol.",
    };
  }

  if (!parsed.hostname) {
    return {
      isValid: false,
      normalizedValue: null,
      reason: "Watch Now Link must include a valid host.",
    };
  }

  return {
    isValid: true,
    normalizedValue: normalized,
  };
}

/**
 * Enforces movie-only ownership and validates optional watchNowLink, downloadLink,
 * and torrentLink fields.
 */
export async function validateMovieDistributionLinks(params: {
  type: string;
  watchNowLink?: string | null;
  downloadLink?: string | null;
  torrentLink?: string | null;
}): Promise<MovieDistributionValidationSuccess | MovieDistributionValidationError> {
  const normWatchNow = normalizeOptionalLinkInput(params.watchNowLink);
  const normDownload = normalizeOptionalLinkInput(params.downloadLink);
  const normTorrent = normalizeOptionalLinkInput(params.torrentLink);

  const hasNonEmptyWatchNow = typeof normWatchNow === "string" && normWatchNow.length > 0;
  const hasNonEmptyDownload = typeof normDownload === "string" && normDownload.length > 0;
  const hasNonEmptyTorrent = typeof normTorrent === "string" && normTorrent.length > 0;

  if (!isMovieType(params.type)) {
    if (hasNonEmptyWatchNow || hasNonEmptyDownload || hasNonEmptyTorrent) {
      return {
        isValid: false,
        field: hasNonEmptyWatchNow
          ? "watchNowLink"
          : hasNonEmptyDownload
            ? "downloadLink"
            : "torrentLink",
        code: "INVALID_MEDIA_TYPE",
        message: "Watch Now Link, Download Link, and Torrent Link can only be set on MOVIE records.",
      };
    }

    return {
      isValid: true,
      watchNowLink: normWatchNow === null ? null : undefined,
      downloadLink: normDownload === null ? null : undefined,
      torrentLink: normTorrent === null ? null : undefined,
    };
  }

  const watchNowResult = await validateWatchNowLink(normWatchNow);
  if (!watchNowResult.isValid) {
    return {
      isValid: false,
      field: "watchNowLink",
      code: "VALIDATION_FAILED",
      message: watchNowResult.reason || "Invalid Watch Now Link.",
    };
  }

  const downloadResult = await validateDownloadLink(normDownload);
  if (!downloadResult.isValid) {
    return {
      isValid: false,
      field: "downloadLink",
      code: "VALIDATION_FAILED",
      message: downloadResult.reason || "Invalid Download Link.",
    };
  }

  const torrentResult = await validateTorrentLink(normTorrent);
  if (!torrentResult.isValid) {
    return {
      isValid: false,
      field: "torrentLink",
      code: "VALIDATION_FAILED",
      message: torrentResult.reason || "Invalid Torrent Link.",
    };
  }

  return {
    isValid: true,
    watchNowLink: watchNowResult.normalizedValue,
    downloadLink: downloadResult.normalizedValue,
    torrentLink: torrentResult.normalizedValue,
  };
}

const optionalUrlField = z
  .union([z.string().trim().url("Must be a valid URL"), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v === "" ? null : v));

export const AdminCreateMediaSchema = z.object({
  type: MediaTypeSchema.default("MOVIE"),
  title: z.string().trim().min(1, "Title is required").max(300),
  originalTitle: z.string().trim().max(300).optional().nullable(),
  synopsis: z.string().trim().max(5000).optional().nullable(),
  releaseDate: z.string().trim().optional().nullable(),
  runtimeMinutes: z.number().int().positive().max(2000).optional().nullable(),
  originCountry: z.string().trim().max(10).optional().nullable(),
  rating: z.number().min(0).max(10).optional().nullable(),
  posterUrl: optionalUrlField,
  backdropUrl: optionalUrlField,
  trailerUrl: optionalUrlField,
  hidden: z.boolean().optional().default(false),
  lockedFields: z.array(z.string()).optional().default([]),
  genreIds: z.array(z.string().trim().min(1)).optional(),
  moodIds: z.array(z.string().trim().min(1)).optional(),
  originalLanguageIds: z.array(z.string().trim().min(1)).optional(),
  audioLanguageIds: z.array(z.string().trim().min(1)).optional(),
  subtitleLanguageIds: z.array(z.string().trim().min(1)).optional(),
  languageIds: z.array(z.string().trim().min(1)).optional(),
  watchNowLink: z.string().optional().nullable(),
  downloadLink: z.string().optional().nullable(),
  torrentLink: z.string().optional().nullable(),
});

export const AdminUpdateMediaSchema = z.object({
  title: z.string().trim().min(1, "Title cannot be empty").max(300).optional(),
  originalTitle: z.string().trim().max(300).optional().nullable(),
  synopsis: z.string().trim().max(5000).optional().nullable(),
  releaseDate: z.string().trim().optional().nullable(),
  runtimeMinutes: z.number().int().positive().max(2000).optional().nullable(),
  originCountry: z.string().trim().max(10).optional().nullable(),
  rating: z.number().min(0).max(10).optional().nullable(),
  posterUrl: optionalUrlField,
  backdropUrl: optionalUrlField,
  trailerUrl: optionalUrlField,
  hidden: z.boolean().optional(),
  lockedFields: z.array(z.string()).optional(),
  genreIds: z.array(z.string().trim().min(1)).optional(),
  moodIds: z.array(z.string().trim().min(1)).optional(),
  originalLanguageIds: z.array(z.string().trim().min(1)).optional(),
  audioLanguageIds: z.array(z.string().trim().min(1)).optional(),
  subtitleLanguageIds: z.array(z.string().trim().min(1)).optional(),
  languageIds: z.array(z.string().trim().min(1)).optional(),
  watchNowLink: z.string().optional().nullable(),
  downloadLink: z.string().optional().nullable(),
  torrentLink: z.string().optional().nullable(),
});
