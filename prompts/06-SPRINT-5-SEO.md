# Sprint 5: SEO

Paste this after the master prompt (`00-ANTIGRAVITY-MASTER-PROMPT.md`) has been accepted and the previous sprint is reviewed.

```text
SPRINT 5: SEO
Goal: indexable, high-quality discovery pages without thin content.

Build:
1. Dynamic metadata (title, description, canonical, Open Graph) for title, genre, mood, list and similar pages.
2. sitemap.xml (split by type), robots.txt, JSON-LD (Movie, TVSeries, ItemList, BreadcrumbList).
3. Pages: genre/[slug], mood/[slug], list/[slug] (LandingPage), "movies like X", "anime like X", language and year pages.
4. Quality gate: a page is indexable only with >= 8 titles and a unique intro; otherwise `noindex`. Server blocks publishing a LandingPage that fails the gate.
5. Internal linking: similar titles, related genres, breadcrumbs.
6. ISR/revalidation settings per page type.

Acceptance:
- Lighthouse SEO >= 95 on sampled pages; structured data validates.
- No duplicate canonicals; paginated pages handled correctly.

Follow the master prompt process: Implementation Plan artifact first and wait for my approval; small commits; run /verify; browser-verify at 360/768/1280px in dark and light; finish with a Walkthrough artifact. Tick completed items in docs/13-MVP-CHECKLIST.md. Do not start the next sprint.
```
