# Sprint 0: Foundation

Paste this after the master prompt (`00-ANTIGRAVITY-MASTER-PROMPT.md`) has been accepted and the previous sprint is reviewed.

```text
SPRINT 0: FOUNDATION
Goal: a running, tested, deployable skeleton with the design tokens and database in place.

Build:
1. Next.js (App Router, TypeScript strict) + Tailwind + pnpm, ESLint + Prettier, Vitest + Playwright, Husky pre-commit running lint, typecheck and scripts/legal-scan.sh.
2. src/styles/tokens.css and Tailwind mapping exactly as in docs/07-DESIGN-SYSTEM.md (dark + light, prefers-color-scheme default, header toggle persisted). Fonts via next/font.
3. src/config/brand.ts (name, tagline, logo placeholder, contact/takedown email).
4. Prisma 7 setup with prisma/schema.prisma as given, first migration, raw SQL migration for pg_trgm, tsvector + GIN index on Media, trigram indexes on Media.title and MediaAlias.alias, and CHECK (value BETWEEN 1 AND 5) on Rating.
5. docker-compose.yml for PostgreSQL + Redis for local dev. .env.example already exists; add a typed env loader with Zod that fails fast.
6. Auth.js with email magic link; role on session; middleware that blocks /admin unless role is EDITOR, MODERATOR or ADMIN.
7. Base layout: Header (logo, SearchCommand shell, theme toggle, account), Footer (legal links, attribution placeholder, contact), skeleton components, 404 and error pages.
8. src/lib: db, cache (Redis), rate-limit, logger (structured), validation helpers. Standard API error envelope from docs/09-API-SPEC.md.
9. GitHub Actions CI: lint, typecheck, unit, build, migration check, legal scan.
10. Health endpoint GET /api/v1/health.

Acceptance:
- pnpm dev serves a styled empty shell in both themes; tokens only, no raw hex in components.
- pnpm lint, typecheck, test, build and scripts/legal-scan.sh all pass.
- Visiting /admin while logged out redirects to login; as USER shows 403.
- README explains setup in under 10 commands.

Follow the master prompt process: Implementation Plan artifact first and wait for my approval; small commits; run /verify; browser-verify at 360/768/1280px in dark and light; finish with a Walkthrough artifact. Tick completed items in docs/13-MVP-CHECKLIST.md. Do not start the next sprint.
```
