import { validateWatchUrl } from "@/adapters/availability/validator";

export interface AvailabilityCsvRow {
  mediaId: string;
  provider: string;
  type: string;
  region: string;
  quality?: string;
  audio?: string;
  price?: string;
  currency?: string;
  url: string;
}

export interface CsvValidationResult {
  validRows: AvailabilityCsvRow[];
  errors: { row: number; error: string; raw: string }[];
}

export async function parseAvailabilityCsv(csvText: string): Promise<CsvValidationResult> {
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const validRows: AvailabilityCsvRow[] = [];
  const errors: { row: number; error: string; raw: string }[] = [];

  if (lines.length <= 1) {
    return { validRows, errors: [{ row: 0, error: "CSV is empty or missing data rows", raw: "" }] };
  }

  // Parse header
  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const expectedCols = ["mediaid", "provider", "type", "region", "url"];

  for (const col of expectedCols) {
    if (!header.includes(col)) {
      return {
        validRows,
        errors: [{ row: 1, error: `Missing required CSV column: '${col}'`, raw: lines[0] }],
      };
    }
  }

  const mediaIdIdx = header.indexOf("mediaid");
  const providerIdx = header.indexOf("provider");
  const typeIdx = header.indexOf("type");
  const regionIdx = header.indexOf("region");
  const urlIdx = header.indexOf("url");
  const qualityIdx = header.indexOf("quality");
  const audioIdx = header.indexOf("audio");
  const priceIdx = header.indexOf("price");
  const currencyIdx = header.indexOf("currency");

  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i];
    const cols = rawLine.split(",").map((c) => c.trim());

    if (cols.length < 5) {
      errors.push({ row: i + 1, error: "Row has insufficient columns", raw: rawLine });
      continue;
    }

    const mediaId = cols[mediaIdIdx];
    const provider = cols[providerIdx];
    const type = cols[typeIdx]?.toUpperCase();
    const region = cols[regionIdx]?.toUpperCase();
    const url = cols[urlIdx];

    if (!mediaId || !provider || !type || !region || !url) {
      errors.push({ row: i + 1, error: "Required fields cannot be blank", raw: rawLine });
      continue;
    }

    const validTypes = ["SUBSCRIPTION", "RENT", "BUY", "FREE", "ADS"];
    if (!validTypes.includes(type)) {
      errors.push({
        row: i + 1,
        error: `Invalid availability type '${type}'. Must be one of: ${validTypes.join(", ")}`,
        raw: rawLine,
      });
      continue;
    }

    if (region.length !== 2 && region !== "GLOBAL") {
      errors.push({
        row: i + 1,
        error: `Invalid region code '${region}'. Must be a 2-letter uppercase ISO code or 'GLOBAL'`,
        raw: rawLine,
      });
      continue;
    }

    // Provider URL security & allowlist validation
    const urlValidation = await validateWatchUrl(url);
    if (!urlValidation.isValid) {
      errors.push({
        row: i + 1,
        error: urlValidation.reason || "URL failed allowlist validation",
        raw: rawLine,
      });
      continue;
    }

    validRows.push({
      mediaId,
      provider,
      type,
      region,
      url: urlValidation.normalizedUrl || url,
      quality: qualityIdx !== -1 ? cols[qualityIdx] || undefined : undefined,
      audio: audioIdx !== -1 ? cols[audioIdx] || undefined : undefined,
      price: priceIdx !== -1 ? cols[priceIdx] || undefined : undefined,
      currency: currencyIdx !== -1 ? cols[currencyIdx] || undefined : undefined,
    });
  }

  return { validRows, errors };
}
