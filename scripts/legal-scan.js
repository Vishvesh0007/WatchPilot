#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const DEFAULT_CONFIG_PATH = path.join(__dirname, "legal-scan.config.json");

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizePath(filePath) {
  return String(filePath || "").replace(/\\/g, "/");
}

function loadConfig(options = {}) {
  const configPath = options.configPath || process.env.LEGAL_SCAN_CONFIG || DEFAULT_CONFIG_PATH;
  let fileConfig = {};

  if (configPath && fs.existsSync(configPath)) {
    const raw = fs.readFileSync(configPath, "utf-8");
    fileConfig = JSON.parse(raw);
  }

  const envBlockedDomains = process.env.LEGAL_SCAN_BLOCKED_DOMAINS
    ? process.env.LEGAL_SCAN_BLOCKED_DOMAINS.split(",")
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean)
    : [];

  const blockedDomains = Array.from(
    new Set([
      ...(Array.isArray(fileConfig.blockedDomains) ? fileConfig.blockedDomains : []),
      ...envBlockedDomains,
      ...(Array.isArray(options.blockedDomains) ? options.blockedDomains : []),
    ].map((d) => String(d).trim().toLowerCase()).filter(Boolean))
  );

  const blockedHostKeywords = Array.from(
    new Set([
      ...(Array.isArray(fileConfig.blockedHostKeywords) ? fileConfig.blockedHostKeywords : []),
      ...(Array.isArray(options.blockedHostKeywords) ? options.blockedHostKeywords : []),
    ].map((k) => String(k).trim().toLowerCase()).filter(Boolean))
  );

  return {
    blockedDomains,
    blockedHostKeywords,
    blocklistDefinitionFiles: Array.isArray(fileConfig.blocklistDefinitionFiles)
      ? fileConfig.blocklistDefinitionFiles.map(normalizePath)
      : ["src/adapters/availability/validator.ts"],
    scanDirs: Array.isArray(options.scanDirs)
      ? options.scanDirs
      : Array.isArray(fileConfig.scanDirs)
        ? fileConfig.scanDirs
        : ["src", "prisma", "schemas"],
    ignoreDirs: Array.isArray(fileConfig.ignoreDirs)
      ? fileConfig.ignoreDirs
      : ["node_modules", ".next", ".git"],
  };
}

const STATIC_RULES = [
  {
    code: "DRM_CIRCUMVENTION",
    message: "DRM bypass or circumvention pattern detected.",
    pattern:
      /\b(?:bypass[-_ ]?drm|drm[-_ ]?bypass|circumvent[-_ ]?drm|drm[-_ ]?circumvention|strip[-_ ]?drm|remove[-_ ]?drm|crack[-_ ]?drm|disable[-_ ]?drm|defeat[-_ ]?drm|widevine[-_ ]?(?:crack|bypass|decrypt|key[-_ ]?extract)|cdm[-_ ]?(?:bypass|extract|dump)|fairplay[-_ ]?bypass|playready[-_ ]?bypass)\b/i,
  },
  {
    code: "STREAM_PROXY",
    message: "Unauthorized streaming proxy or provider-restriction bypass pattern detected.",
    pattern:
      /(?:\b(?:video|stream|hls|m3u8|media|embed)[_-](?:proxy|proxying)\b|\bproxy[_-](?:video|stream|hls|m3u8|media)\b|\b(?:video|stream|hls|m3u8|media|embed)(?:Proxy|Proxying)\b|\bproxy(?:Video|Stream|Hls|M3u8|Media)\b|\/(?:api\/)?(?:stream[-_ ]?proxy|video[-_ ]?proxy|proxy[-_ ]?stream|proxy[-_ ]?video|hls[-_ ]?proxy|m3u8[-_ ]?proxy)\b|\bunauthorized[_-](?:stream|streaming|embed)\b|\bunauthorized(?:Stream|Streaming|Embed)\b|\bpirate[_-](?:stream|streaming|embed)\b|\bpirate(?:Stream|Streaming|Embed)\b|\bbypass[-_ ]?(?:geo[-_ ]?block|provider[-_ ]?restrictions?)\b|\bconceal[-_ ]?(?:media[-_ ]?origin|stream[-_ ]?origin)\b)/i,
  },
  {
    code: "PIRACY_SOURCE",
    message: "Prohibited piracy source, scraper, or unauthorized file-host link pattern detected.",
    pattern:
      /(?:\b(?:pirate[-_ ]?(?:scraper|indexer|mirror|site|source|api|feed|download|release|bay)|scrape[-_ ]?(?:pirates?|torrents?)|torrent[-_ ]?(?:scraper|indexer|mirror|leech|piracy)|piracy[-_ ](?:source|feed|site|endpoint|mirror)|piracy(?:Source|Feed|Site|Endpoint|Mirror|Link)|piracy_link|piracy-link|yts[-_ ]?(?:api|movie|torrent)|yify|eztv|warez|leech[-_ ]?link|gdrive[-_ ]?link)\b|drive\.google\.com\/uc\b|(?:source|provider|feed|origin|classification|category|type)[-_ ]?(?:kind|type|category|source)?\s*[:=]\s*["'`](?:piracy|pirate|pirated|warez|unauthorized[-_ ]?torrent|torrent[-_ ]?piracy)["'`])/i,
  },
  {
    code: "UNAUTHORIZED_DISTRIBUTION",
    message: "Unauthorized copyrighted distribution identifier or classification detected.",
    pattern:
      /(?:\bunauthorized[_-](?:distribution|download|torrent|copy|copies|media|release)\b|\bunauthorized(?:Distribution|Download|Torrent|Copy|Copies|Media|Release)\b|\b(?:unlicensed[-_ ]?(?:distribution|download|torrent|stream|media)|pirated[-_ ]?(?:movie|copy|copies|content|download|torrent|source|media|release)|copyright[-_ ]?(?:bypass|circumvent)|bypass[-_ ]?copyright|ignore[-_ ]?copyright)\b|(?:(?:distribution|license|licence|rights|copyright|content|media|link|access)[-_ ]?(?:status|type|classification|mode|category|policy|source|rights)|classification)\s*[:=]\s*["'`](?:unauthorized(?:[-_ ]?(?:distribution|download|torrent|copy|media))?|unlicensed|pirated|infringing|bootleg|illegal)["'`]|(?:allow|enable|permit|skip|bypass)[-_ ]?(?:unauthorized|piracy|pirated|unlicensed|rights[-_ ]?check|copyright[-_ ]?check)\w*\s*[:=]\s*true\b)/i,
  },
];

function isBareDomainBlocklistEntry(line) {
  const trimmed = line.trim();
  if (/https?:\/\/|magnet:|downloadLink|torrentLink|\//i.test(trimmed)) {
    return false;
  }
  return /^["'][a-z0-9.-]+\.[a-z]{2,}["']\s*,?$/i.test(trimmed);
}

function isBlocklistDefinitionFile(filePath, config) {
  const norm = normalizePath(filePath);
  return config.blocklistDefinitionFiles.some((allowed) => norm === allowed || norm.endsWith(`/${allowed}`));
}

function scanContent(content, filePath = "<inline>", options = {}) {
  const config = options._resolvedConfig || loadConfig(options);
  const violations = [];
  const lines = String(content).split(/\r?\n/);
  const canDefineBlocklist = isBlocklistDefinitionFile(filePath, config);

  let inDefaultBlockedDomains = false;

  const domainRules = config.blockedDomains.map((domain) => ({
    domain,
    pattern: new RegExp(`(^|[^a-z0-9-])${escapeRegex(domain)}($|[^a-z0-9.-])`, "i"),
  }));

  const hostKeywordRules = config.blockedHostKeywords.map((keyword) => ({
    keyword,
    pattern: new RegExp(`(?<![a-z0-9-])${escapeRegex(keyword)}(?![a-z0-9-])`, "i"),
  }));

  lines.forEach((line, index) => {
    const lineNumber = index + 1;

    if (canDefineBlocklist) {
      if (/\bDEFAULT_BLOCKED_DOMAINS\s*=\s*new\s+Set\s*\(\s*\[/.test(line)) {
        inDefaultBlockedDomains = true;
      } else if (inDefaultBlockedDomains && /\]\s*\)/.test(line)) {
        inDefaultBlockedDomains = false;
      }
    }

    const skipBlockedDomainCheck =
      canDefineBlocklist && inDefaultBlockedDomains && isBareDomainBlocklistEntry(line);

    for (const rule of STATIC_RULES) {
      if (rule.pattern.test(line)) {
        violations.push({
          filePath,
          lineNumber,
          code: rule.code,
          message: rule.message,
          line: line.trim(),
        });
      }
    }

    if (!skipBlockedDomainCheck) {
      for (const { domain, pattern } of domainRules) {
        if (pattern.test(line)) {
          violations.push({
            filePath,
            lineNumber,
            code: "BLOCKED_DOMAIN",
            message: `Configured blocked domain '${domain}' detected.`,
            line: line.trim(),
          });
        }
      }

      for (const { keyword, pattern } of hostKeywordRules) {
        if (pattern.test(line)) {
          violations.push({
            filePath,
            lineNumber,
            code: "PROHIBITED_FILE_HOST",
            message: `Configured prohibited host keyword '${keyword}' detected.`,
            line: line.trim(),
          });
        }
      }
    }
  });

  return violations;
}

function scanDirectory(dir, config, rootDir = process.cwd(), violations = []) {
  if (!fs.existsSync(dir)) return violations;
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!config.ignoreDirs.includes(entry.name)) {
        scanDirectory(fullPath, config, rootDir, violations);
      }
    } else if (entry.isFile()) {
      const content = fs.readFileSync(fullPath, "utf-8");
      const relPath = normalizePath(path.relative(rootDir, fullPath)) || normalizePath(fullPath);
      const fileViolations = scanContent(content, relPath, { _resolvedConfig: config });
      violations.push(...fileViolations);
    }
  }

  return violations;
}

function scanPaths(targetPaths, options = {}) {
  const rootDir = options.rootDir || process.cwd();
  const config = loadConfig(options);
  const pathsToScan = targetPaths && targetPaths.length > 0 ? targetPaths : config.scanDirs;
  const violations = [];

  for (const target of pathsToScan) {
    const resolved = path.isAbsolute(target) ? target : path.resolve(rootDir, target);
    if (!fs.existsSync(resolved)) continue;
    const stat = fs.statSync(resolved);
    if (stat.isDirectory()) {
      scanDirectory(resolved, config, rootDir, violations);
    } else if (stat.isFile()) {
      const content = fs.readFileSync(resolved, "utf-8");
      const relPath = normalizePath(path.relative(rootDir, resolved)) || normalizePath(resolved);
      violations.push(...scanContent(content, relPath, { _resolvedConfig: config }));
    }
  }

  return violations;
}

function main(argv = process.argv.slice(2)) {
  const violations = scanPaths(argv);
  if (violations.length > 0) {
    for (const v of violations) {
      console.error(`LEGAL SCAN HIT [${v.code}] ${v.filePath}:${v.lineNumber}: ${v.message}`);
      console.error(`  -> ${v.line}`);
    }
    console.error("\nLEGAL SCAN FAILED: prohibited pattern(s) or blocked domain(s) found.");
    process.exit(1);
  }
  console.log("Legal scan passed.");
  return 0;
}

if (require.main === module) {
  main();
}

module.exports = {
  loadConfig,
  scanContent,
  scanDirectory,
  scanPaths,
  main,
};
