import fs from "fs";
import path from "path";
import {
  MetadataAdapter,
  NormalizedMedia,
  NormalizedMediaSchema,
  MediaType,
} from "./interface";
import { logger } from "@/lib/logger";

export class FixtureAdapter implements MetadataAdapter {
  readonly name = "fixture";

  loadAll(): NormalizedMedia[] {
    try {
      const fixturePath = path.resolve(process.cwd(), "prisma/seed/fixtures/catalog.json");
      if (!fs.existsSync(fixturePath)) return [];

      const raw = JSON.parse(fs.readFileSync(fixturePath, "utf-8"));
      const items = (raw.titles || []).map((t: any) => ({
        ...t,
        source: "fixture",
        sourceUpdatedAt: new Date().toISOString(),
      }));

      return items.filter((item: any) => {
        const parsed = NormalizedMediaSchema.safeParse(item);
        if (!parsed.success) {
          logger.warn("Fixture validation issue", { title: item.title, errors: parsed.error.issues });
          return false;
        }
        return true;
      });
    } catch (err) {
      logger.error("Failed to load catalog fixtures", {}, err);
      return [];
    }
  }

  async fetchTrending(type?: MediaType): Promise<NormalizedMedia[]> {
    const all = this.loadAll();
    if (!type) return all;
    return all.filter((m) => m.type === type);
  }

  async search(query: string, type?: MediaType): Promise<NormalizedMedia[]> {
    const q = query.toLowerCase();
    const all = this.loadAll();
    return all.filter((m) => {
      const matchType = !type || m.type === type;
      const matchTitle = m.title.toLowerCase().includes(q) || (m.originalTitle && m.originalTitle.toLowerCase().includes(q));
      return matchType && matchTitle;
    });
  }

  async fetchById(externalId: string): Promise<NormalizedMedia | null> {
    const all = this.loadAll();
    return all.find((m) => Object.values(m.externalIds).some((v) => String(v) === externalId)) || null;
  }
}

export const fixtureAdapter = new FixtureAdapter();
