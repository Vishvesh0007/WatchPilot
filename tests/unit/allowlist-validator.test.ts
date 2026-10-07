import { describe, it, expect } from "vitest";
import { validateWatchUrl, isAllowlistedDomain } from "@/adapters/availability/validator";

describe("Availability Allowlist & Security Validator", () => {
  describe("Positive Validations (Approved Legal Providers)", () => {
    it("approves official Netflix URLs", async () => {
      const res = await validateWatchUrl("https://www.netflix.com/title/60023642");
      expect(res.isValid).toBe(true);
      expect(res.domain).toBe("netflix.com");
    });

    it("approves official Crunchyroll URLs", async () => {
      const res = await validateWatchUrl("https://crunchyroll.com/series/G675KZZZX/attack-on-titan");
      expect(res.isValid).toBe(true);
      expect(res.domain).toBe("crunchyroll.com");
    });

    it("approves official Prime Video URLs", async () => {
      const res = await validateWatchUrl("https://www.primevideo.com/detail/0STQJ569");
      expect(res.isValid).toBe(true);
      expect(res.domain).toBe("primevideo.com");
    });

    it("approves regional or subdomained provider URLs (e.g. tv.apple.com)", async () => {
      const res = await validateWatchUrl("https://tv.apple.com/us/movie/spirited-away");
      expect(res.isValid).toBe(true);
      expect(res.domain).toBe("apple.com");
    });

    it("approves Hotstar India URLs", async () => {
      const res = await validateWatchUrl("https://www.hotstar.com/in/movies/spirited-away/1260");
      expect(res.isValid).toBe(true);
      expect(res.domain).toBe("hotstar.com");
    });

    it("approves JioCinema and MUBI", async () => {
      const jio = await validateWatchUrl("https://www.jiocinema.com/movies/sample/123");
      expect(jio.isValid).toBe(true);

      const mubi = await validateWatchUrl("https://mubi.com/films/spirited-away");
      expect(mubi.isValid).toBe(true);
    });
  });

  describe("Negative Validations (Security & Protocol Rules)", () => {
    it("rejects non-HTTPS unencrypted protocols", async () => {
      const res = await validateWatchUrl("http://www.netflix.com/title/60023642");
      expect(res.isValid).toBe(false);
      expect(res.reason).toContain("strictly use HTTPS");
    });

    it("rejects invalid, malformed, or relative URLs", async () => {
      const res = await validateWatchUrl("not-a-valid-url");
      expect(res.isValid).toBe(false);
      expect(res.reason).toContain("Invalid URL format");
    });

    it("rejects raw IP address destinations", async () => {
      const res1 = await validateWatchUrl("https://192.168.1.100/watch");
      expect(res1.isValid).toBe(false);
      expect(res1.reason).toContain("IP addresses");

      const res2 = await validateWatchUrl("https://1.1.1.1/video");
      expect(res2.isValid).toBe(false);
      expect(res2.reason).toContain("IP addresses");
    });

    it("rejects all known URL shorteners", async () => {
      const shorteners = [
        "https://bit.ly/3watchNetflix",
        "https://tinyurl.com/movie-link",
        "https://t.co/randomLink",
        "https://goo.gl/stream",
        "https://is.gd/watch",
      ];

      for (const url of shorteners) {
        const res = await validateWatchUrl(url);
        expect(res.isValid).toBe(false);
        expect(res.reason?.toLowerCase()).toContain("shortener");
      }
    });

    it("rejects known blocked or pirate streaming hosts", async () => {
      const blocked = [
        "https://123movies.to/watch/spirited-away",
        "https://fmovies.to/film/sample",
        "https://thepiratebay.org/description/123",
        "https://yts.mx/movies/inception",
      ];

      for (const url of blocked) {
        const res = await validateWatchUrl(url);
        expect(res.isValid).toBe(false);
      }
    });

    it("rejects look-alike and attacker subdomain spoofing", async () => {
      // Subdomain spoof: attacker owns attacker.com and uses netflix.com as subdomain
      const spoof1 = await validateWatchUrl("https://netflix.com.attacker.com/watch");
      expect(spoof1.isValid).toBe(false);
      expect(spoof1.reason).toContain("not in the approved ProviderDomain allowlist");

      // Hyphenated look-alike
      const spoof2 = await validateWatchUrl("https://netflix-free-movies.com/watch");
      expect(spoof2.isValid).toBe(false);
      expect(spoof2.reason).toContain("not in the approved ProviderDomain allowlist");

      // Crunchyroll look-alike
      const spoof3 = await validateWatchUrl("https://crunchyroll.phishing.io/stream");
      expect(spoof3.isValid).toBe(false);
    });

    it("rejects unapproved legitimate domains (e.g. random store)", async () => {
      const res = await validateWatchUrl("https://example.com/movie");
      expect(res.isValid).toBe(false);
      expect(res.reason).toContain("not in the approved ProviderDomain allowlist");
    });
  });

  describe("Synchronous Helper isAllowlistedDomain", () => {
    it("correctly identifies allowlisted vs unallowlisted domains", () => {
      expect(isAllowlistedDomain("netflix.com")).toBe(true);
      expect(isAllowlistedDomain("www.netflix.com")).toBe(true);
      expect(isAllowlistedDomain("crunchyroll.com")).toBe(true);
      expect(isAllowlistedDomain("primevideo.com")).toBe(true);
      expect(isAllowlistedDomain("randomsite.xyz")).toBe(false);
      expect(isAllowlistedDomain("bit.ly")).toBe(false);
    });
  });
});
