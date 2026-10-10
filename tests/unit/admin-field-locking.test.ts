import { describe, it, expect } from "vitest";

interface MediaRecord {
  id: string;
  title: string;
  synopsis: string;
  rating: number;
  runtimeMinutes: number;
  lockedFields: string[];
}

function applyMetadataSync(
  existing: MediaRecord,
  incoming: Partial<Omit<MediaRecord, "id" | "lockedFields">>
): { updated: MediaRecord; preservedFields: string[] } {
  const preservedFields: string[] = [];
  const updated = { ...existing };

  for (const [key, value] of Object.entries(incoming)) {
    if (existing.lockedFields.includes(key)) {
      preservedFields.push(key);
    } else {
      (updated as any)[key] = value;
    }
  }

  return { updated, preservedFields };
}

describe("Admin Field Locking Invariant", () => {
  it("preserves locked fields during automated metadata sync", () => {
    const existing: MediaRecord = {
      id: "movie-spirited-away-2001",
      title: "Spirited Away",
      synopsis: "Manual staff-edited editorial synopsis crafted by curators.",
      rating: 8.6,
      runtimeMinutes: 125,
      lockedFields: ["synopsis", "rating"],
    };

    const incomingScrape = {
      title: "Spirited Away (Updated)",
      synopsis: "Generic scraper automated synopsis that would overwrite curator copy.",
      rating: 7.2,
      runtimeMinutes: 126,
    };

    const { updated, preservedFields } = applyMetadataSync(existing, incomingScrape);

    // Locked fields preserved
    expect(updated.synopsis).toBe("Manual staff-edited editorial synopsis crafted by curators.");
    expect(updated.rating).toBe(8.6);
    expect(preservedFields).toContain("synopsis");
    expect(preservedFields).toContain("rating");

    // Unlocked fields updated
    expect(updated.title).toBe("Spirited Away (Updated)");
    expect(updated.runtimeMinutes).toBe(126);
  });
});
