#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

const PATTERN = /magnet:\?|\.torrent|torrent(ing)?[^a-z]|direct[-_ ]?download|download[-_ ]?link|gdrive[-_ ]?link|drive\.google\.com\/uc|bypass[-_ ]?drm|hubcloud|gdflix|pixeldrain/i;

const DIRS_TO_SCAN = ["src", "prisma", "schemas"];
let hasHits = false;

function scanDir(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules" && entry.name !== ".next") {
        scanDir(fullPath);
      }
    } else if (entry.isFile()) {
      const content = fs.readFileSync(fullPath, "utf-8");
      const lines = content.split("\n");
      lines.forEach((line, index) => {
        if (PATTERN.test(line) && !line.includes("legal-scan")) {
          console.error(`LEGAL SCAN HIT: ${fullPath}:${index + 1}: ${line.trim()}`);
          hasHits = true;
        }
      });
    }
  }
}

for (const dir of DIRS_TO_SCAN) {
  scanDir(path.resolve(process.cwd(), dir));
}

if (hasHits) {
  console.error("\nLEGAL SCAN FAILED: forbidden piracy pattern(s) found.");
  process.exit(1);
}

console.log("Legal scan passed.");
