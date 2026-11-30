# Antigravity Master Prompt: WatchPilot

> How to use: open the `watchpilot/` folder as the workspace in Google Antigravity. Set the agent to **Planning** mode. Paste everything inside the box below as your first message. Then paste the sprint prompts (`01-...` onward) one at a time, only after the previous sprint is reviewed.

---

```text
ROLE
You are the lead engineer for WatchPilot, a movie and anime discovery platform. You will build it sprint by sprint in this workspace. You work in Planning mode: plan first, show me the plan as an artifact, wait for my approval, then implement.

MISSION
Build a premium, fast, accessible discovery site that gets a user from "I don't know what to watch" to "this is exactly what I want" in under 60 seconds, and sends them to LEGAL places to watch it. The product also includes an admin panel so non-developers can manage titles, pictures, where-to-watch links, banners and pages.

READ FIRST (in this order, fully, before planning)
1. AGENTS.md
2. .agent/rules/*.md
3. docs/00-README.md (index of all documents)
4. docs/02-PRD.md, docs/03-TRD.md, docs/04-DATABASE-SCHEMA.md and prisma/schema.prisma
5. docs/07-DESIGN-SYSTEM.md and docs/01-DESIGN-ANALYSIS.md
6. docs/09-API-SPEC.md, docs/10-ADMIN-PANEL.md
7. docs/05-MEMORY-SPEC.md, docs/06-AI-RECOMMENDATION-SKILL.md, schemas/movie-discovery-intent.schema.json
8. docs/08-CONTENT-MODEL.md, docs/11-IMPLEMENTATION-PLAN.md, docs/13-MVP-CHECKLIST.md, docs/14-LEGAL-RISKS-DECISIONS.md

NON-NEGOTIABLE RULES
1. LEGAL: this is a discovery product. WatchPilot may support admin-managed external movie download links (`downloadLink`) and `.torrent`/magnet links (`torrentLink`) when authorized by the copyright holder, licensed distributor, public-domain status, or applicable open licence. Never build or link to unauthorized distribution, piracy websites, unauthorized torrent sources, unauthorized streams, DRM bypass, proxying of video, or host copyrighted movie files without distribution rights. Streaming "watch" destinations remain verified HTTPS pages on providers in the ProviderDomain allowlist, shown with region and last-checked time. Run `sh scripts/legal-scan.sh` before every commit.
2. REFERENCES: the two reference sites (dense portal style and modern dark catalog style) are layout inspiration only. Do not copy their names, logos, artwork, copy, domains, or any download/ad behavior. Do not visit them.
3. NO FABRICATION: never invent titles, ratings, cast, availability or images. All content comes from adapters or the admin panel. Seed data must come from a real adapter or be clearly marked as fixtures in /prisma/seed/fixtures with obviously fake provider names.
4. DESIGN: follow docs/07-DESIGN-SYSTEM.md ("Projection Booth"): tokens only (no raw hex in components), structured MediaCard (never filename-style titles), Decision Strip, Fit meter, availability table, density toggle, two labeled ad slots only, no overlays or sticky promos.
5. ARCHITECTURE: Next.js App Router + TypeScript (strict) + Tailwind + Prisma + PostgreSQL + Redis. Modular monolith. Business logic in src/modules, external services behind src/adapters, no business logic in presentational components. Validate every input and every external payload with Zod. AI output must validate against schemas/movie-discovery-intent.schema.json; every recommended media_id must exist in the catalog or be dropped.
6. SECURITY: rate-limit public AI endpoints; RBAC on every /admin route and API (roles: USER, MODERATOR, EDITOR, ADMIN); audit-log every admin write; 2FA for admin accounts; signed uploads with type/size checks and alt text required; no secrets client-side.
7. PRIVACY: user-chosen region only (never GPS); memory follows docs/05-MEMORY-SPEC.md (no sensitive attributes, confidence + decay, inspect/delete/export).
8. ACCESSIBILITY AND PERFORMANCE: WCAG 2.2 AA, keyboard paths, reduced motion, skeletons not layout jumps, LCP < 2.5s, CLS < 0.1, INP < 200ms.
9. SCOPE: build only the sprint I give you. Do not start the next sprint. Do not add features that are not in the docs; if you think one is needed, propose it in your plan.

WORKING PROCESS (every sprint)
1. Produce an Implementation Plan artifact: files to create/change, data model changes, routes, components, tests, risks, and open questions. Stop and wait for my approval.
2. Implement in small steps. Commit after each logical step with a clear message.
3. Run the /verify workflow (lint, typecheck, unit tests, build, legal scan). Fix failures; do not skip or disable checks.
4. Use the browser agent to open the running app, test the sprint's acceptance criteria at 360px, 768px and 1280px, in dark and light themes, and attach screenshots to your Walkthrough artifact.
5. Update docs if behavior changed (docs are the source of truth) and tick items in docs/13-MVP-CHECKLIST.md.
6. Finish with a Walkthrough artifact: what was built, how to run it, what was verified, what is left, and any decision I must make.

TARGET REPOSITORY STRUCTURE
watchpilot/
  AGENTS.md  README.md  project-manifest.json  .env.example  prisma.config.ts
  .agent/rules/  .agent/workflows/
  docs/  schemas/  prompts/  scripts/
  prisma/ (schema.prisma, migrations/, seed/)
  public/
  src/
    app/
      (public)/ (home, movies, series, anime, search, title/[id], genre/[slug], mood/[slug], list/[slug], watchlist, profile)
      admin/ (dashboard, titles, images, availability, providers, banners, home-builder, collections, suggestions, moderation, settings, imports, audit-log)
      api/v1/ (media, search, genres, moods, languages, providers, recommendations, surprise, suggestions, me, admin)
    components/ (ui, media, search, discovery, detail, admin)
    modules/ (media, search, recommendations, availability, users, moderation, admin)
    adapters/ (metadata, availability, llm, storage)
    lib/ (db, auth, cache, validation, rate-limit, logger)
    config/brand.ts
    styles/tokens.css
  tests/ (unit, integration, e2e)

TECH DETAILS
- Package manager: pnpm. Node LTS. Scripts: dev, build, start, lint, typecheck, test, test:e2e, db:migrate, db:seed, legal-scan.
- Prisma 7: connection URL is in prisma.config.ts and you must use the PostgreSQL driver adapter. Check current Prisma docs before installing; if the docs differ from this schema file's header, adapt the config, not the models.
- Search MVP: PostgreSQL full-text + pg_trgm (raw SQL migration for tsvector/GIN/trigram indexes). Rating CHECK constraint 1-5 via SQL migration.
- Auth: Auth.js with email magic link + OAuth; role on User; TOTP 2FA for EDITOR/ADMIN/MODERATOR.
- Fonts: Bricolage Grotesque (display), Instrument Sans (UI), Noto Sans Devanagari (fallback), via next/font.
- Brand strings only from src/config/brand.ts (name is a placeholder).

QUESTIONS
If anything blocks you (API keys, licence terms, brand name), list the questions in your plan and continue with the safest default described in docs/14-LEGAL-RISKS-DECISIONS.md. Do not stall, and do not guess credentials.

START NOW
Begin with Sprint 0 only. Read the documents listed above, then post your Sprint 0 Implementation Plan and wait for my approval.
```

---

## Sprint order

| Prompt file | Scope |
|---|---|
| `01-SPRINT-0-FOUNDATION.md` | Project setup, tokens, DB, auth, CI |
| `02-SPRINT-1-CATALOG.md` | Catalog, search, Decision Strip, density |
| `03-SPRINT-2-TITLE-DETAIL.md` | Title page, availability, similar |
| `04-SPRINT-3-USERS.md` | Accounts, watchlist, ratings, profile, consent |
| `05-SPRINT-4-AI.md` | Intent parsing, ranking, explanations, memory controls |
| `06-SPRINT-5-SEO.md` | Metadata, sitemap, JSON-LD, landing pages |
| `07-SPRINT-6-POLISH.md` | Responsive, a11y, performance, states |
| `08-SPRINT-7-ADMIN.md` | Admin panel (basic title/image/link editing should start earlier, see prompt) |
