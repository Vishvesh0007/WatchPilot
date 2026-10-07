# Sprint 1: Catalog and search

Paste this after the master prompt (`00-ANTIGRAVITY-MASTER-PROMPT.md`) has been accepted and the previous sprint is reviewed.

```text
SPRINT 1: CATALOG AND SEARCH
Goal: browse and search a real catalog quickly, with the Decision Strip and density modes.

Build:
1. Metadata adapter interface (src/adapters/metadata) with a TMDB implementation (movies/TV) and Jikan implementation (anime). Zod-validate every response. Store external IDs and sourceUpdatedAt. Respect rate limits and required attribution (footer text from docs/14).
2. Import job: CLI + service to import a configurable number of popular/recent titles per type, genres, languages, and credits. Never overwrite fields listed in Media.lockedFields. Seed moods and genre-to-mood mappings from a reviewed JSON file in prisma/seed.
3. GET /api/v1/media, /search, /search/suggest, /genres, /moods, /languages, /surprise per docs/09-API-SPEC.md (filters: type, genre, mood, language, country, year, runtime, rating, sort recent|viewed|trending|random, pagination).
4. Pages: Home, Movies, Series, Anime, Search, Genre. Components: MediaCard (structured, max 2 badges, max 2 availability chips), MediaGrid, SortTabs, FilterBar (chips + drawer on mobile), DiscoveryRail (searchable genres/languages with counts, drawer below 1024px), TrendingStrip, Pagination (numbered + jump to last), SearchCommand with "/" shortcut and suggestions.
5. Density toggle (Compact/Comfortable) with the column counts in docs/01-DESIGN-ANALYSIS.md; choice persisted locally.
6. Decision Strip (rules-based, no AI yet): mood chips + time chips -> one pick with a reason built from matched fields, "Another pick" never repeats in a session. Surprise me button.
7. Page header with live counts ("N titles, M added this week").
8. Redis caching per docs/03-TRD.md.

Acceptance:
- Cards never show filename-style strings; poster alt text present.
- Search handles typos (trigram) and aliases, returns < 300ms on cached/simple queries locally.
- Language and region (if set) filters work from nav buckets.
- Skeletons for every async region; no layout shift on load.
- Unit tests for filters and ranking; integration tests for the API; one Playwright flow: home -> Decision Strip -> pick.

Follow the master prompt process: Implementation Plan artifact first and wait for my approval; small commits; run /verify; browser-verify at 360/768/1280px in dark and light; finish with a Walkthrough artifact. Tick completed items in docs/13-MVP-CHECKLIST.md. Do not start the next sprint.
```
