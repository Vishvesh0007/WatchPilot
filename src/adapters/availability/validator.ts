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

  // 4. Reject URL shorteners
  for (const shortener of KNOWN_URL_SHORTENERS) {
    if (isDomainMatch(hostname, shortener)) {
      return {
        isValid: false,
        reason: `URL shorteners (${hostname}) are strictly prohibited. Links must point directly to the destination provider.`,
      };
    }
  }

  // 5. Check against blocked domains
  let isBlocked = false;
  try {
    const blockedDb = await db.blockedDomain.findFirst({
      where: { domain: hostname },
    });
    if (blockedDb) isBlocked = true;
  } catch {
    // fallback to static blocked set
  }

  if (isBlocked || DEFAULT_BLOCKED_DOMAINS.has(hostname)) {
    return {
      isValid: false,
      reason: `Domain '${hostname}' is on the blocked domain list and cannot be used.`,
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

