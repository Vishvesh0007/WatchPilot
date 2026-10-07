# Sprint 2: Title detail, availability, admin-lite

Paste this after the master prompt (`00-ANTIGRAVITY-MASTER-PROMPT.md`) has been accepted and the previous sprint is reviewed.

```text
SPRINT 2: TITLE DETAIL, WHERE TO WATCH, ADMIN-LITE
Goal: a cinematic title page with legal availability, and a minimal admin so content can be managed from now on.

Build:
1. Availability adapter interface + TMDB watch-provider implementation (attribution shown in footer and on the table). Store source and lastCheckedAt. Refresh job with TTLs per docs/03-TRD.md.
2. GET /api/v1/media/:id?region=IN returning metadata, genres, moods, cast, availability (region-filtered), similar titles, ratings summary.
3. Title page: backdrop hero with poster overlap and scrim, breadcrumb, metadata chips, Fit meter (only when computed), actions [Where to watch] [Trailer] [Save] [Rate], collapsible Story and details, cast and crew, seasons/episodes (series/anime), similar-titles rail, right rail (Trending this week, Popular).
4. Availability table exactly as specified in docs/07-DESIGN-SYSTEM.md: region selector, grouping Subscription -> Free/Ads -> Rent -> Buy, "Checked N h ago", stale rows folded under "May be outdated", empty state copy, links with rel="noopener noreferrer", never render a link whose domain is not in ProviderDomain.
5. Trailer embed using the provider's approved embed only, lazy-loaded on click.
6. ADMIN-LITE (subset of docs/10-ADMIN-PANEL.md): /admin layout, dashboard stub, Titles list/edit (with lockedFields), Images (signed upload to object storage, alt text + source required, poster/backdrop crop preview), Where to watch editor (provider, type, region, price, link) with server-side allowlist validation (HTTPS, ProviderDomain, no shorteners, BlockedDomain), Providers + ProviderDomain management (ADMIN only), audit log writes for every change.

Acceptance:
- Admin can replace a poster and add a watch link without code changes; a link to a non-allowlisted or blocked domain is rejected with a clear reason.
- A title with no availability in the region shows the empty state, not blank space.
- Detail page first render < 2.5s locally with throttled mobile profile; hero text contrast >= 4.5:1.
- Tests: allowlist validator (positive and negative cases incl. look-alike domains and shorteners), availability grouping, stale folding.

Follow the master prompt process: Implementation Plan artifact first and wait for my approval; small commits; run /verify; browser-verify at 360/768/1280px in dark and light; finish with a Walkthrough artifact. Tick completed items in docs/13-MVP-CHECKLIST.md. Do not start the next sprint.
```
