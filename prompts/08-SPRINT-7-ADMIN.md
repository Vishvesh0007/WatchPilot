# Sprint 7: Admin panel (complete)

Paste this after the master prompt (`00-ANTIGRAVITY-MASTER-PROMPT.md`) has been accepted and the previous sprint is reviewed.

```text
SPRINT 7: ADMIN PANEL (COMPLETE)
Goal: finish everything in docs/10-ADMIN-PANEL.md that Sprint 2's admin-lite did not cover.

Build:
1. Roles ADMIN/EDITOR/MODERATOR enforced in middleware and in every admin API; TOTP 2FA setup and enforcement; 8-hour idle session expiry; /admin noindex and rate-limited.
2. Dashboard: counts, top searches, zero-result searches, stale-availability alerts.
3. Titles: merge duplicates, hide/unhide, bulk actions; field locking UI.
4. Where to watch: CSV bulk import with row-level validation report, "recheck now".
5. Banners: upload + alt text + link + dates + slot (HOME_BANNER, RAIL_SLOT); automatic "Advertisement" label; link validated against BlockedDomain; saved with rel="noopener noreferrer sponsored".
6. Homepage builder: reorder/toggle sections, manual or rule-based rails, schedule dates, draft/publish with preview.
7. Collections and landing pages with SEO fields and quality gate.
8. Taxonomy (genres, moods, languages) management.
9. Suggestions inbox (approve -> import job, reject with reason).
10. Moderation: reports queue, review publish/hide/remove, user warn/suspend.
11. Site settings: brand, default region, footer links, attribution, takedown email, announcement bar, feature flags.
12. Imports: run/schedule metadata imports, job history, errors.
13. Audit log viewer with filters.

Acceptance:
- Each module has role-based tests (allowed and forbidden).
- Every write produces an AuditLog row with before/after.
- There is no field anywhere in the admin that accepts unauthorized distribution links, piracy/blocked domains, or unauthorized file-host URLs (optional movie `downloadLink` and `torrentLink` fields must enforce `BlockedDomain` checks and authorized-distribution policy); tests assert server-side rejection of prohibited links.
- Draft changes are invisible publicly until published.

Follow the master prompt process: Implementation Plan artifact first and wait for my approval; small commits; run /verify; browser-verify at 360/768/1280px in dark and light; finish with a Walkthrough artifact. Tick completed items in docs/13-MVP-CHECKLIST.md. Do not start the next sprint.
```
