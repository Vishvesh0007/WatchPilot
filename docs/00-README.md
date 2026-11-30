# WatchPilot: Documentation Index

**Version:** 1.1 | **Working name:** WatchPilot (final brand TBD) | **Tagline:** Stop scrolling. Start watching.

WatchPilot is a lawful movie and anime discovery platform: catalog, search, AI-assisted recommendations, watchlists, ratings, **legal** watch-provider availability, and authorized external movie download/torrent links, with an admin panel to manage titles, pictures, links, banners and pages.

It takes layout and interaction ideas from two reference catalog sites (a dense portal style and a modern dark catalog style) and deliberately excludes their unauthorized download behavior, branding, copy and ad behavior.

## Documents

| File | Purpose |
|---|---|
| `01-DESIGN-ANALYSIS.md` | Reference analysis: what is adopted, what is rejected, information architecture |
| `02-PRD.md` | Product definition, legal boundary, personas, MVP scope, metrics, roadmap |
| `03-TRD.md` | Architecture, search, recommendation pipeline, caching, security, targets, deployment |
| `04-DATABASE-SCHEMA.md` | Data model decisions (canonical schema: `../prisma/schema.prisma`) |
| `05-MEMORY-SPEC.md` | Personalization memory, decay, privacy controls |
| `06-AI-RECOMMENDATION-SKILL.md` | AI agent workflow, hard rules, intent schema |
| `07-DESIGN-SYSTEM.md` | "Projection Booth" design system, tokens, components |
| `08-CONTENT-MODEL.md` | Media types and metadata strategy |
| `09-API-SPEC.md` | Public, user and admin API |
| `10-ADMIN-PANEL.md` | Admin roles, modules, image and link rules, admin API |
| `11-IMPLEMENTATION-PLAN.md` | Sprints 0-7, definition of done, UI checklist |
| `12-AGENTS-AND-CODING-RULES.md` | Rules for AI coding agents |
| `13-MVP-CHECKLIST.md` | Release checklist |
| `14-LEGAL-RISKS-DECISIONS.md` | Legal/privacy notes, risks, open items, default decisions |
| `15-SYSTEM-ARCHITECTURE-AND-OPERATIONS-MANUAL.md` | Complete architecture, PostgreSQL/Docker, admin panel & operations manual |

## Other project files

| Path | Purpose |
|---|---|
| `AGENTS.md` | Short instructions read by AI coding agents |
| `.agent/rules/` | Always-on rules for Antigravity (legal, design, code style, project) |
| `.agent/workflows/` | Reusable workflows: `/verify`, `/new-sprint`, `/legal-review` |
| `prompts/` | Master prompt and one prompt per sprint for Antigravity |
| `prisma/schema.prisma`, `prisma.config.ts` | Database schema and Prisma 7 config |
| `schemas/movie-discovery-intent.schema.json` | Canonical AI intent schema |
| `scripts/legal-scan.sh` | Fails the build on prohibited piracy, DRM-bypass, stream-proxy, and unauthorized-distribution patterns |
| `.env.example` | Required environment variables |

## Source-of-truth rules

- Design tokens: `07-DESIGN-SYSTEM.md`
- Database: `prisma/schema.prisma`
- AI intent: `schemas/movie-discovery-intent.schema.json`
- Legal boundary: `02-PRD.md` and `.agent/rules/01-legal-content.md`

## Important boundary

Do not copy names, logos, artwork, text, domains, branding or unauthorized download infrastructure from the reference sites. Recreate UX patterns only.
