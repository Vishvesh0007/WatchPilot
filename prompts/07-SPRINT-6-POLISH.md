# Sprint 6: Polish

Paste this after the master prompt (`00-ANTIGRAVITY-MASTER-PROMPT.md`) has been accepted and the previous sprint is reviewed.

```text
SPRINT 6: POLISH
Goal: production-ready quality.

Build and verify:
1. Responsive pass at 360/768/1280/1536px in both density modes and both themes.
2. Accessibility: keyboard paths for search, filters, cards, availability table, dialogs; focus rings; aria-live for Decision Strip; axe checks in Playwright; reduced-motion behavior.
3. Performance: LCP < 2.5s, CLS < 0.1, INP < 200ms on a throttled mobile profile; image sizing/priority; font loading; bundle review.
4. Loading, empty and error states everywhere; 404/500 pages with next steps.
5. Observability: structured logs, error tracker, latency and cache metrics, LLM cost metrics.
6. Abuse controls: rate limits, bot protection on forms, link moderation.
7. Attribution footer for data sources; takedown/contact page; Terms and Privacy pages (placeholders flagged for legal review).
8. Motion polish per docs/07-DESIGN-SYSTEM.md (one load moment, no parallax).

Acceptance: all items in the UI pull-request checklist (docs/11-IMPLEMENTATION-PLAN.md) pass; a written performance and accessibility report in docs/reports/.

Follow the master prompt process: Implementation Plan artifact first and wait for my approval; small commits; run /verify; browser-verify at 360/768/1280px in dark and light; finish with a Walkthrough artifact. Tick completed items in docs/13-MVP-CHECKLIST.md. Do not start the next sprint.
```
