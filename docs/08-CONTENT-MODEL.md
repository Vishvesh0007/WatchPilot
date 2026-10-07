# Content Model & Metadata Strategy

> Part of the WatchPilot documentation set. Source of truth: this file for its topic. See `00-README.md` for the index.

## Content model

Media types: Movie, Anime Movie, TV Series, Anime Series, TV Show, Special.

Required metadata: title, original title, type, release date/year, poster, synopsis. Optional: backdrop, runtime, genres, moods, languages, countries, cast, director, studio, seasons, episodes, age rating, external IDs, trailer, ratings.

Anime extras: studio, source material, status, episode count, season, aired dates, themes, demographic, watch order.

Structured card metadata, not filenames:

```json
{ "year": 2026, "languages": ["Hindi", "English"], "format": ["4K"], "type": "movie" }
```

Provider record example:

```json
{ "provider": "Example Streaming Service", "region": "IN", "availability": "SUBSCRIPTION",
  "quality": "HD", "last_checked_at": "2026-10-06T12:00:00Z" }
```

Freshness: core metadata daily/weekly; availability as often as the source permits; ratings near real time; popularity hourly/daily.

Data rules: canonicalize titles; store external IDs; track source and freshness; never fabricate metadata; availability always timestamped.
