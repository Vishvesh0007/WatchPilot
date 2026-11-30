import fs from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";

export const KNOWN_URL_SHORTENERS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "ow.ly",
  "is.gd",
  "buff.ly",
  "adf.ly",
  "goo.gl",
  "rb.gy",
  "shorte.st",
  "cutt.ly",
  "snip.ly",
  "tr.im",
  "v.gd",
  "bl.ink",
  "tiny.cc",
]);

export const DEFAULT_BLOCKED_DOMAINS = new Set([
  "thepiratebay.org",
  "1337x.to",
  "rarbg.to",
  "yts.mx",
  "fmovies.to",
  "torrentgalaxy.to",
  "rapidgator.net",
  "mega.nz",
  "zippyshare.com",
  "mediafire.com",
  "uploaded.net",
  "gdflix.cfd",
  "pixeldrain.com",
]);

export const DEFAULT_ALLOWLISTED_DOMAINS = [
  { domain: "netflix.com", provider: "Netflix" },
  { domain: "primevideo.com", provider: "Prime Video" },
  { domain: "amazon.com", provider: "Prime Video" },
  { domain: "hotstar.com", provider: "Disney+ Hotstar" },
  { domain: "disneyplus.com", provider: "Disney+" },
  { domain: "crunchyroll.com", provider: "Crunchyroll" },
  { domain: "sonyliv.com", provider: "SonyLIV" },
  { domain: "jiocinema.com", provider: "JioCinema" },
  { domain: "apple.com", provider: "Apple TV" },
  { domain: "tv.apple.com", provider: "Apple TV" },
  { domain: "zee5.com", provider: "ZEE5" },
  { domain: "max.com", provider: "Max" },
  { domain: "hulu.com", provider: "Hulu" },
  { domain: "mubi.com", provider: "MUBI" },
];

export interface ValidationResult {
  isValid: boolean;
  reason?: string;
  normalizedUrl?: string;
  domain?: string;
  providerName?: string;
}

/**
 * Extracts and normalizes the effective domain from a URL hostname.
 * Handles subdomains properly (e.g. www.netflix.com -> netflix.com, tv.apple.com -> apple.com or tv.apple.com).
 */
export function extractHostname(urlStr: string): string | null {
  try {
    const parsed = new URL(urlStr);
    return parsed.hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    return null;
  }
}

/**
 * Checks whether a given hostname matches an allowed domain.
 * Ensures that 'netflix.com.attacker.com' does NOT match 'netflix.com'.
 * Only exact match or authentic subdomain (e.g. 'sub.domain.com' ending in '.domain.com') is accepted.
 */
export function isDomainMatch(hostname: string, allowedDomain: string): boolean {
  const normHost = hostname.toLowerCase();
  const normAllowed = allowedDomain.toLowerCase();

  if (normHost === normAllowed) return true;
  if (normHost.endsWith(`.${normAllowed}`)) return true;

  return false;
}

export interface HostCheckResult {
  blocked: boolean;
  reason?: string;
}

function loadConfiguredBlockPolicy(): {
  blockedDomains: string[];
  blockedHostKeywords: string[];
} {
  try {
    const configPath =
      process.env.LEGAL_SCAN_CONFIG ||
      path.resolve(process.cwd(), "scripts/legal-scan.config.json");
    if (!fs.existsSync(configPath)) {
      return { blockedDomains: [], blockedHostKeywords: [] };
    }
    const parsed = JSON.parse(fs.readFileSync(configPath, "utf-8")) as {
      blockedDomains?: unknown;
      blockedHostKeywords?: unknown;
    };
    const envBlocked = process.env.LEGAL_SCAN_BLOCKED_DOMAINS
      ? process.env.LEGAL_SCAN_BLOCKED_DOMAINS.split(",")
          .map((d) => d.trim().toLowerCase())
          .filter(Boolean)
      : [];
    return {
      blockedDomains: [
        ...(Array.isArray(parsed.blockedDomains)
          ? parsed.blockedDomains.map((d) => String(d).trim().toLowerCase()).filter(Boolean)
          : []),
        ...envBlocked,
      ],
      blockedHostKeywords: Array.isArray(parsed.blockedHostKeywords)
        ? parsed.blockedHostKeywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean)
        : [],
    };
  } catch {
    return { blockedDomains: [], blockedHostKeywords: [] };
  }
}

/**
 * Checks whether a hostname or path matches known shorteners, blocked domains,
 * or configured prohibited file-host patterns.
 */
export async function isBlockedOrShortenerHost(
  hostname: string,
  urlPath: string = ""
): Promise<HostCheckResult> {
  const normHost = hostname.toLowerCase().replace(/\.$/, "");

  for (const shortener of KNOWN_URL_SHORTENERS) {
    if (isDomainMatch(normHost, shortener)) {
      return {
        blocked: true,
        reason: `URL shorteners (${normHost}) are strictly prohibited. Links must point directly to the destination.`,
      };
    }
  }

  const configuredPolicy = loadConfiguredBlockPolicy();
  for (const keyword of configuredPolicy.blockedHostKeywords) {
    if (normHost.includes(keyword)) {
      return {
        blocked: true,
        reason: `Host '${normHost}' matches a prohibited file-host pattern and cannot be used.`,
      };
    }
  }

  if (normHost === "drive.google.com" && urlPath.toLowerCase().startsWith("/uc")) {
    return {
      blocked: true,
      reason: "Direct Google Drive file-host bypass links are not permitted.",
    };
  }

  let dbBlockedDomains: string[] = [];
  try {
    const blockedRows = await db.blockedDomain.findMany({ select: { domain: true } });
    dbBlockedDomains = blockedRows.map((row) => row.domain);
  } catch {
    // fallback to static and configured blocked sets when DB is offline
  }

  for (const blocked of [
    ...DEFAULT_BLOCKED_DOMAINS,
    ...configuredPolicy.blockedDomains,
    ...dbBlockedDomains,
  ]) {
    if (isDomainMatch(normHost, blocked)) {
      return {
        blocked: true,
        reason: `Domain '${normHost}' is on the blocked domain list and cannot be used.`,
      };
    }
  }

  return { blocked: false };
}

/**
 * Checks whether a hostname is blocked via DEFAULT_BLOCKED_DOMAINS or the BlockedDomain table.
 */
export async function isBlockedDomain(hostname: string): Promise<boolean> {
  const result = await isBlockedOrShortenerHost(hostname);
  return result.blocked;
}

/**
 * Validates a watch link against security, HTTPS, shortener, and allowlist rules.
 */
export async function validateWatchUrl(
  urlInput: string,
  allowedDomainsOverride?: { domain: string; provider?: string }[]
): Promise<ValidationResult> {
  const trimmed = urlInput.trim();

  // 1. URL parsing
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      isValid: false,
      reason: "Invalid URL format. Must be a complete web address (e.g. https://www.netflix.com/title/...).",
    };
  }

  // 2. Protocol must be HTTPS
  if (parsed.protocol !== "https:") {
    return {
      isValid: false,
      reason: "Insecure protocol. Watch links must strictly use HTTPS.",
    };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");

  // 3. Reject IP addresses
  const isIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname) || hostname.includes(":");
  if (isIp || hostname === "localhost") {
    return {
      isValid: false,
      reason: "IP addresses and localhost are not valid watch providers.",
    };
  }

  // 4 & 5. Reject URL shorteners and blocked domains
  const hostCheck = await isBlockedOrShortenerHost(hostname, parsed.pathname);
  if (hostCheck.blocked) {
    return {
      isValid: false,
      reason: hostCheck.reason,
    };
  }

  // 6. Check against ProviderDomain allowlist
  let allowlist: { domain: string; provider?: string }[] = [];

  if (allowedDomainsOverride) {
    allowlist = allowedDomainsOverride;
  } else {
    try {
      const activeDomains = await db.providerDomain.findMany({
        where: { active: true },
        include: { provider: true },
      });
      if (activeDomains.length > 0) {
        allowlist = activeDomains.map((ad) => ({
          domain: ad.domain,
          provider: ad.provider.name,
        }));
      } else {
        allowlist = DEFAULT_ALLOWLISTED_DOMAINS;
      }
    } catch {
      allowlist = DEFAULT_ALLOWLISTED_DOMAINS;
    }
  }

  // Match against allowlisted domains
  const matched = allowlist.find((entry) => isDomainMatch(hostname, entry.domain));

  if (!matched) {
    return {
      isValid: false,
      reason: `Domain '${hostname}' is not in the approved ProviderDomain allowlist. An admin must register this domain before links can be added.`,
    };
  }

  return {
    isValid: true,
    normalizedUrl: parsed.toString(),
    domain: matched.domain,
    providerName: matched.provider,
  };
}

/**
 * Fast synchronous check whether a domain is part of the default allowlist.
 */
export function isAllowlistedDomain(domainInput: string): boolean {
  const norm = domainInput.toLowerCase().trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  return DEFAULT_ALLOWLISTED_DOMAINS.some((d) => isDomainMatch(norm, d.domain));
}

