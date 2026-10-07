# Implementation Plan

> Part of the WatchPilot documentation set. Source of truth: this file for its topic. See `00-README.md` for the index.

## Implementation plan

| Sprint | Scope |
|---|---|
| 0 Foundation | Next.js, TypeScript, Tailwind, design tokens, ESLint/Prettier, database, Prisma, Auth, CI, `config/brand.ts` |
| 1 Catalog | Media/genre/mood/language models, seed via adapters, home grid, MediaCard, density toggle, pagination, search (FTS + trigram), region/language filters, rules-based Decision Strip, Surprise me |
| 2 Detail | Hero, metadata, cast, trailer, similar titles, availability table with freshness |
| 3 User | Login, watchlist, ratings, preferences, profile, region setting, consent banner |
| 4 AI | Intent extraction, candidate retrieval, ranking, explanations, feedback capture, memory controls |
| 5 SEO | Dynamic metadata, sitemap, robots, JSON-LD, genre/mood/similar pages with quality gate |
| 6 Polish | Responsive, accessibility, performance, error/empty states, analytics, abuse controls, attribution footer, "Suggest a title" |
| 7 Admin panel | Roles + 2FA, titles and image management, availability with domain allowlist, banners, homepage builder, collections/landing pages, moderation, settings, audit log (10-ADMIN-PANEL.md). Basic title/image/link editing should ship with Sprint 2 so content can be managed from the start |

**Definition of Done:** TypeScript passes; tests pass; responsive states done; keyboard works; loading/error/empty states exist; analytics event defined; no unauthorized media distribution introduced; production build succeeds; UI checklist (5.11) satisfied.

### UI pull-request checklist

- [x] Tokens only; no raw hex in components
- [x] No filename-style strings on cards
- [x] Provider URL never rendered without region and last-checked
- [x] Works at 360, 768, 1280, 1536px in both density modes
- [x] Keyboard and reduced-motion verified
- [x] No overlapping or sticky promotional element
- [x] Skeleton, empty and error states present
