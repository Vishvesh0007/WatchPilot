# API Specification

> Part of the WatchPilot documentation set. Source of truth: this file for its topic. See `00-README.md` for the index.

## API specification

Base: `/api/v1`. All inputs validated with Zod. Errors use one envelope:

```json
{ "error": { "code": "VALIDATION_FAILED", "message": "…", "details": [] } }
```

### Public

| Method | Path | Notes |
|---|---|---|
| GET | `/media` | filters: type, genre, mood, language, country, year, runtime, rating, provider, availability, region, sort (`recent|viewed|trending|random`), page, limit |
| GET | `/media/:id?region=IN` | metadata, genres, moods, cast, availability (region-filtered), similar, ratings summary |
| GET | `/search?q=&type=&…` | `{ items, pagination:{page,limit,total} }` |
| GET | `/search/suggest?q=` | cached 5 min |
| GET | `/genres`, `/moods`, `/providers`, `/languages` | with counts |
| GET | `/recommendations/home?region=IN` | trending, personalized, because-you-liked, latest, mood rails |
| POST | `/recommendations/query` | `{ query, limit, session?:{mood,time_available_minutes}, region? }` → `{ intent, items:[{media, fit_score, reason}], explanation }`; rate-limited |
| GET | `/surprise?…filters` | one random verified title honoring filters |
| POST | `/suggestions/title` | `{ title, year?, note? }`; text only, URLs rejected |

### Authenticated (`/me`)

`GET/POST /me/watchlist`, `DELETE /me/watchlist/:mediaId`, `POST /me/ratings` (`value` 1-5), `POST /me/reviews`, `GET/PATCH /me/profile`, `GET /me/memory`, `DELETE /me/memory/:id`, `DELETE /me/memory`, `GET /me/export`, `DELETE /me` (account deletion).

### Admin (RBAC + audit logged)

Basic routes are listed here; the full admin API, roles and panel modules are in 10-ADMIN-PANEL.md.

`POST /admin/media/import`, `PATCH /admin/media/:id`, `POST /admin/reports/:id/resolve`.

### Provider and distribution link safety

Streaming watch URLs must be verified, normalized, HTTPS, tied to a known provider (`ProviderDomain`), and region-aware. Admin-managed movie `downloadLink` (external download URL) and `torrentLink` (`.torrent` URL or `magnet:` link) fields are restricted to authorized distribution (copyright holder, licensed distributor, public domain, or open licence), validated against `BlockedDomain`, protected by RBAC, and audit-logged (`10-ADMIN-PANEL.md`). Arbitrary user-submitted URLs are never accepted as watch or download destinations. Reviews, collections and suggestions containing links are rejected or stripped.
