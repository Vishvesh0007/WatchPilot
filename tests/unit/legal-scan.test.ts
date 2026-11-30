import { describe, it, expect, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

interface LegalScanViolation {
  filePath: string;
  lineNumber: number;
  code: string;
  message: string;
  line: string;
}

interface LegalScanConfig {
  blockedDomains: string[];
  blockedHostKeywords: string[];
  blocklistDefinitionFiles: string[];
  scanDirs: string[];
  ignoreDirs: string[];
}

interface LegalScanModule {
  loadConfig: (options?: {
    configPath?: string;
    blockedDomains?: string[];
    blockedHostKeywords?: string[];
    scanDirs?: string[];
  }) => LegalScanConfig;
  scanContent: (
    content: string,
    filePath?: string,
    options?: {
      configPath?: string;
      blockedDomains?: string[];
      blockedHostKeywords?: string[];
    }
  ) => LegalScanViolation[];
  scanPaths: (
    targetPaths?: string[],
    options?: {
      rootDir?: string;
      configPath?: string;
      blockedDomains?: string[];
    }
  ) => LegalScanViolation[];
}

const require = createRequire(import.meta.url);
const legalScan = require("../../scripts/legal-scan.js") as LegalScanModule;

const tempDirs: string[] = [];

afterEach(() => {
  delete process.env.LEGAL_SCAN_BLOCKED_DOMAINS;
  delete process.env.LEGAL_SCAN_CONFIG;
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe("Legal Scanner (Context-Aware Policy Enforcement)", () => {
  describe("Positive Cases — Permitted Movie Download & Torrent Features", () => {
    it("allows a downloadLink field in Prisma, Zod, TypeScript, and admin form code", () => {
      const sample = `
        // Prisma & TypeScript models
        export interface MovieLinks {
          downloadLink?: string | null;
          download_link?: string | null;
        }
        const schema = z.object({
          downloadLink: z.string().url().nullable().optional(),
        });
        // Admin UI input
        const field = '<input name="downloadLink" placeholder="Enter movie download URL" />';
      `;

      const violations = legalScan.scanContent(sample, "src/components/admin/MovieForm.tsx");
      expect(violations).toEqual([]);
    });

    it("allows a torrentLink field in Prisma, Zod, TypeScript, and admin form code", () => {
      const sample = `
        export interface MovieTorrentFields {
          torrentLink?: string | null;
          torrent_link?: string | null;
        }
        const schema = z.object({
          torrentLink: z.string().nullable().optional(),
        });
        const label = "Torrent Link";
        const placeholder = "Enter torrent URL or magnet link";
      `;

      const violations = legalScan.scanContent(sample, "src/components/admin/MovieForm.tsx");
      expect(violations).toEqual([]);
    });

    it("allows a .torrent URL handler and authorized .torrent distribution link", () => {
      const sample = `
        export function isTorrentUrl(value: string): boolean {
          const parsed = new URL(value);
          return parsed.protocol === "https:" && parsed.pathname.toLowerCase().endsWith(".torrent");
        }

        const authorizedSample = {
          title: "Big Buck Bunny",
          licenseStatus: "OPEN_LICENSE",
          torrentLink: "https://archive.org/download/BigBuckBunny/BigBuckBunny.torrent",
        };
      `;

      const violations = legalScan.scanContent(sample, "src/modules/media/distribution.ts");
      expect(violations).toEqual([]);
    });

    it("allows a magnet-link parser and authorized magnet link handling", () => {
      const sample = `
        export function parseMagnetLink(uri: string) {
          if (!uri.toLowerCase().startsWith("magnet:?")) return null;
          const params = new URLSearchParams(uri.slice("magnet:?".length));
          return {
            xt: params.get("xt"),
            dn: params.get("dn"),
            tr: params.getAll("tr"),
          };
        }

        const openMovieMagnet =
          "magnet:?xt=urn:btih:c12fe1c06bba254a9dc9f519b335aa7c1367a88a&dn=Sintel";
      `;

      const violations = legalScan.scanContent(sample, "src/lib/magnet-parser.ts");
      expect(violations).toEqual([]);
    });

    it("allows an authorized external download-link workflow", () => {
      const sample = `
        export type DistributionBasis =
          | "COPYRIGHT_HOLDER"
          | "LICENSED_DISTRIBUTOR"
          | "PUBLIC_DOMAIN"
          | "OPEN_LICENSE";

        export async function saveAuthorizedMovieLinks(input: {
          mediaId: string;
          type: "MOVIE";
          downloadLink: string | null;
          torrentLink: string | null;
          basis: DistributionBasis;
        }) {
          return {
            mediaId: input.mediaId,
            downloadLink: input.downloadLink,
            torrentLink: input.torrentLink,
            distributionStatus: "authorized",
            externalUrl: "https://download.blender.org/peach/bigbuckbunny_movies/BigBuckBunny_320x180.mp4",
          };
        }
      `;

      const violations = legalScan.scanContent(sample, "src/modules/admin/movie-links.ts");
      expect(violations).toEqual([]);
    });
  });

  describe("Negative Cases — Prohibited Piracy, Unauthorized Distribution, Proxies, and DRM Bypass", () => {
    it("rejects explicitly prohibited piracy-source configurations and scrapers", () => {
      const piracyConfigs = [
        'const piracySource = "https://mirror.example/feed.json";',
        "export async function scrapeTorrents(query: string) { return []; }",
        "const scraper = new pirateScraper();",
        'const sourceConfig = { sourceType: "piracy", endpoint: "https://index.example" };',
        'const directFileHost = "https://drive.google.com/uc?id=abc123";',
        'const gdriveLink = "https://example.invalid/redirect";',
        'const hostUrl = "https://gdflix.cfd/file/xyz";',
      ];

      for (const snippet of piracyConfigs) {
        const violations = legalScan.scanContent(snippet, "src/adapters/bad-source.ts");
        expect(violations.length).toBeGreaterThan(0);
      }
    });

    it("rejects configured blocked domains and supports configurable domain policy", () => {
      // Default configured blocked domain fails outside blocklist definition
      const defaultHit = legalScan.scanContent(
        'const torrentLink = "https://thepiratebay.org/torrent/12345";',
        "src/modules/media/bad.ts"
      );
      expect(defaultHit.some((v) => v.code === "BLOCKED_DOMAIN")).toBe(true);

      // Custom configurable domain file overrides/extends blocked domains
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "watchpilot-scan-"));
      tempDirs.push(tmpDir);
      const customConfigPath = path.join(tmpDir, "legal-scan.config.json");
      fs.writeFileSync(
        customConfigPath,
        JSON.stringify({
          blockedDomains: ["custom-pirate-mirror.example"],
          blockedHostKeywords: [],
          blocklistDefinitionFiles: [],
        }),
        "utf-8"
      );

      const customHit = legalScan.scanContent(
        'const downloadLink = "https://cdn.custom-pirate-mirror.example/movie.mp4";',
        "src/modules/media/links.ts",
        { configPath: customConfigPath }
      );
      expect(customHit.some((v) => v.code === "BLOCKED_DOMAIN")).toBe(true);

      // Environment variable configurability also works
      process.env.LEGAL_SCAN_BLOCKED_DOMAINS = "env-blocked-host.example";
      const envHit = legalScan.scanContent(
        'const link = "https://env-blocked-host.example/file.torrent";',
        "src/modules/media/links.ts"
      );
      expect(envHit.some((v) => v.code === "BLOCKED_DOMAIN")).toBe(true);
    });

    it("rejects unauthorized distribution classifications and bypass flags", () => {
      const unauthorizedCases = [
        'const mode = "UNAUTHORIZED_DISTRIBUTION";',
        "const unauthorizedDistribution = true;",
        'const record = { downloadLink: "https://example.com/film.mp4", distributionClassification: "unauthorized" };',
        'const movie = { torrentLink: "https://example.com/film.torrent", licenseStatus: "unlicensed" };',
        'const classification = "pirated";',
        "const config = { allowUnauthorizedDownloads: true };",
        "const piratedMovie = { title: 'Sample' };",
      ];

      for (const snippet of unauthorizedCases) {
        const violations = legalScan.scanContent(snippet, "src/modules/admin/movie-links.ts");
        expect(violations.some((v) => v.code === "UNAUTHORIZED_DISTRIBUTION")).toBe(true);
      }
    });

    it("rejects prohibited streaming proxy patterns", () => {
      const proxyCases = [
        "export async function streamProxy(url: string) { return fetch(url); }",
        "export async function video_proxy(req: Request) { return new Response(); }",
        'const route = "/api/stream-proxy";',
        "const hlsProxy = createProxy();",
        "export function bypassGeoBlock(region: string) { return region; }",
        "export const unauthorizedStream = true;",
      ];

      for (const snippet of proxyCases) {
        const violations = legalScan.scanContent(snippet, "src/app/api/v1/bad-proxy/route.ts");
        expect(violations.some((v) => v.code === "STREAM_PROXY")).toBe(true);
      }
    });

    it("rejects DRM circumvention patterns", () => {
      const drmCases = [
        "export function bypassDrm(manifest: string) { return manifest; }",
        'const flag = "bypass-drm";',
        "export function circumventDrm() {}",
        "const key = stripDrm(streamBytes);",
        "const extracted = widevineCrack(pssh);",
      ];

      for (const snippet of drmCases) {
        const violations = legalScan.scanContent(snippet, "src/lib/drm-bad.ts");
        expect(violations.some((v) => v.code === "DRM_CIRCUMVENTION")).toBe(true);
      }
    });
  });

  describe("Repository Scan & Blocklist Registry Handling", () => {
    it("allows bare blocked-domain strings only inside DEFAULT_BLOCKED_DOMAINS in validator.ts", () => {
      const allowedValidator = `
        export const DEFAULT_BLOCKED_DOMAINS = new Set([
          "thepiratebay.org",
          "1337x.to",
        ]);
      `;
      expect(
        legalScan.scanContent(allowedValidator, "src/adapters/availability/validator.ts")
      ).toEqual([]);

      // Using a blocked domain as an actual URL even inside validator.ts still fails
      const badUrlInValidator = `
        const leak = "https://thepiratebay.org/watch";
      `;
      const violations = legalScan.scanContent(
        badUrlInValidator,
        "src/adapters/availability/validator.ts"
      );
      expect(violations.some((v) => v.code === "BLOCKED_DOMAIN")).toBe(true);
    });

    it("passes across the current repository directories (src, prisma, schemas)", () => {
      const violations = legalScan.scanPaths(["src", "prisma", "schemas"], {
        rootDir: process.cwd(),
      });
      expect(violations).toEqual([]);
    });
  });
});
