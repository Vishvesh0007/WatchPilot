# Sprint 3: Users

Paste this after the master prompt (`00-ANTIGRAVITY-MASTER-PROMPT.md`) has been accepted and the previous sprint is reviewed.

```text
SPRINT 3: USERS
Goal: accounts, watchlist, ratings, reviews, preferences, profile, consent.

Build:
1. Endpoints under /api/v1/me: watchlist (GET/POST/DELETE), ratings (1-5), reviews, profile (GET/PATCH incl. region), memory (GET, DELETE one, DELETE all), export, account deletion.
2. Pages: Watchlist, Profile (taste profile, preferences, region, personalization on/off, AI memory on/off, clear history/preferences, export, delete account).
3. WatchlistButton, RatingWidget, ReviewList with moderation status. Link policy: reviews containing URLs are rejected or stripped; text only.
4. "Suggest a title" form (/api/v1/suggestions/title): text only, URLs rejected, rate-limited, feeds the admin Suggestions inbox.
5. Consent banner; analytics events only after consent where required. Event capture for SearchEvent and RecommendationEvent.
6. Report button on reviews and collections creating ContentReport rows.

Acceptance:
- Account deletion removes or anonymizes all user data (cascade/SetNull as in schema) and is tested.
- Export returns a machine-readable file with all personal data.
- Rating outside 1-5 rejected at API and DB level.
- Rate limits verified by tests.

Follow the master prompt process: Implementation Plan artifact first and wait for my approval; small commits; run /verify; browser-verify at 360/768/1280px in dark and light; finish with a Walkthrough artifact. Tick completed items in docs/13-MVP-CHECKLIST.md. Do not start the next sprint.
```
