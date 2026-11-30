# AGENTS.md: WatchPilot

Instructions for any AI coding agent (Antigravity, Claude Code, Cursor, etc.) working in this repository.

## Project
WatchPilot is a lawful movie and anime discovery platform: catalog, search, AI-assisted recommendations, watchlists, ratings, legal watch-provider availability, and authorized external movie download/torrent links, plus an admin panel for content management.

## Source of truth
Documents in `docs/` (index: `docs/00-README.md`), `prisma/schema.prisma`, and `schemas/movie-discovery-intent.schema.json`. If code and docs disagree, stop and ask, or update the docs in the same change.

## Priority order
1. Correctness
2. Legal/safe content model
3. UX clarity
4. Accessibility
5. Performance
6. Visual polish

## Hard rules (summary; full text in `.agent/rules/`)
- **Distribution policy:** WatchPilot may support external movie download links (`downloadLink`) and `.torrent` / magnet links (`torrentLink`) entered by authorized administrators and displayed on the relevant movie details page, provided links represent distribution authorized by the copyright holder, licensed distributor, public-domain status, or applicable open licence. Streaming watch links remain verified HTTPS pages on allowlisted providers, with region and last-checked time.
- **Strictly prohibited:** Unauthorized distribution of copyrighted movies, piracy websites and unauthorized torrent sources, DRM bypass or circumvention, unauthorized video streaming or proxying, hosting copyrighted movie files without distribution rights, and bypassing legitimate streaming-provider restrictions.
- Never invent titles, ratings, cast, availability or images. Content comes from adapters or the admin panel.
- Do not copy reference sites' names, logos, artwork, copy or behavior.
- Validate all external and user input with Zod. AI output must validate against the intent schema; drop any media_id not in the catalog.
- Admin: RBAC on every route and API, audit-log every write, alt text and image source required; optional `downloadLink` and `torrentLink` fields are restricted to authorized movie distribution and can be edited or removed by authorized admins.
- Use design tokens only; follow `docs/07-DESIGN-SYSTEM.md`.

## Commands
`pnpm dev` / `build` / `lint` / `typecheck` / `test` / `test:e2e` / `db:migrate` / `db:seed`, and `sh scripts/legal-scan.sh`.

## Definition of done
TypeScript passes; tests pass; responsive (360/768/1280) in dark and light; keyboard works; loading/error/empty states exist; analytics event defined if relevant; legal scan passes; production build succeeds; docs and checklist updated.

## Process
Plan first (Implementation Plan artifact), wait for approval, implement in small commits, run `/verify`, browser-verify, finish with a Walkthrough. Build only the sprint requested (`prompts/`).
