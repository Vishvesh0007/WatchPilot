import { describe, it, expect } from "vitest";
import { parseAvailabilityCsv } from "@/lib/csv-importer";

describe("Admin CSV Bulk Availability Importer", () => {
  it("successfully parses and validates lawful streaming rows", async () => {
    const csvData = `mediaId,provider,type,region,url,quality,audio
movie-spirited-away-2001,Netflix,SUBSCRIPTION,IN,https://www.netflix.com/title/60023642,4K,ja
anime-frieren-2023,Crunchyroll,SUBSCRIPTION,US,https://www.crunchyroll.com/series/GEXH3WKK0/frieren,1080p,ja`;

    const result = await parseAvailabilityCsv(csvData);
    expect(result.errors.length).toBe(0);
    expect(result.validRows.length).toBe(2);
    expect(result.validRows[0].provider).toBe("Netflix");
    expect(result.validRows[0].region).toBe("IN");
    expect(result.validRows[1].provider).toBe("Crunchyroll");
  });

  it("strictly rejects rows with unauthorized or prohibited streaming domains", async () => {
    const csvData = `mediaId,provider,type,region,url
movie-spirited-away-2001,PirateHost,FREE,IN,https://freemovies.xyz/watch/spirited-away
movie-spirited-away-2001,Netflix,SUBSCRIPTION,IN,https://www.netflix.com/title/60023642`;

    const result = await parseAvailabilityCsv(csvData);
    expect(result.errors.length).toBe(1);
    expect(result.errors[0].row).toBe(2);
    expect(result.errors[0].error).toContain("Domain");
    expect(result.validRows.length).toBe(1);
    expect(result.validRows[0].provider).toBe("Netflix");
  });

  it("rejects rows with invalid availability types and malformed regions", async () => {
    const csvData = `mediaId,provider,type,region,url
movie-spirited-away-2001,Netflix,INVALID_TYPE,IN,https://www.netflix.com/title/60023642
movie-spirited-away-2001,Netflix,SUBSCRIPTION,INVALID_REGION_CODE,https://www.netflix.com/title/60023642`;

    const result = await parseAvailabilityCsv(csvData);
    expect(result.errors.length).toBe(2);
    expect(result.errors[0].error).toContain("Invalid availability type");
    expect(result.errors[1].error).toContain("Invalid region code");
    expect(result.validRows.length).toBe(0);
  });

  it("handles empty CSV input cleanly", async () => {
    const result = await parseAvailabilityCsv("");
    expect(result.errors.length).toBe(1);
    expect(result.validRows.length).toBe(0);
  });
});
