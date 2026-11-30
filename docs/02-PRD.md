# Product Requirements (PRD)

> Part of the WatchPilot documentation set. Source of truth: this file for its topic. See `00-README.md` for the index.

## Product definition

### 1.1 Statement

A personalized movie and anime discovery engine that gets a user from "I don't know what to watch" to "this is exactly what I want" in under 60 seconds, and points them to **legal** places to watch it.

### 1.2 Legal boundary (non-negotiable)

The product stores **metadata, recommendations, ratings, watchlists, trailers, legal watch-provider availability, and authorized external movie download/torrent links**. It must not host copyrighted movie files without distribution rights, proxy unauthorized video streams, bypass DRM, or link to piracy websites or unauthorized torrent sources.

All external movie download URLs (`downloadLink`) and `.torrent`/magnet links (`torrentLink`) must represent distribution authorized by the copyright holder, licensed distributor, public-domain status, or applicable open licence.

Out of scope permanently: unauthorized distribution of copyrighted movies; piracy websites and unauthorized torrent sources; DRM bypass or circumvention; unauthorized video streaming or proxying; hosting copyrighted movie files without distribution rights; bypassing legitimate streaming-provider restrictions; user-submitted download or external URLs.

### 1.3 Problem

Catalogs are huge; deciding takes longer than watching. Databases store information but rarely answer: *"What should I watch right now, given my mood, time and taste?"*

### 1.4 Goals

Primary: (1) confident recommendation in < 60 s; (2) useful discovery without an account; (3) recommendations improve with interaction; (4) SEO-friendly discovery pages; (5) a community layer around ratings and collections.
Secondary: return visits, taste profile, provider click-through, support for movies, anime, TV and anime series.

### 1.5 Non-goals

Hosting copyrighted media files without distribution rights, unauthorized streaming, piracy downloads, bypassing provider restrictions or DRM, impersonating a provider.

### 1.6 Personas

| Persona | Needs |
|---|---|
| A. Casual watcher | Mood, runtime, one simple pick, "why this" |
| B. Cinephile | Deep metadata, similar titles, cast/director exploration, lists, advanced filters |
| C. Anime fan | Genre, studio, seasons, episode count, similar anime, watch order, availability |
| D. Group watcher | Shared preferences, common pick, shortlist |

## Product requirements

### 3.1 Core journeys

1. **Quick discovery:** Home → Decision Strip (mood, time) → one pick → title page → legal provider
2. **Natural language:** Home → AI Watch Finder → query → parsed intent → recommendations → title
3. **Similar title:** Search/title → Similar titles → filter → watchlist
4. **SEO:** Google → genre/mood/list page → filter → title → provider

### 3.2 MVP requirements

**Home:** hero search; Decision Strip; trending strip; sort tabs + catalog grid; genre/language shortcuts; anime section; personalized rail for signed-in users.

**Search:** full-text, typo tolerance, tabs (Movies / Series / Anime), filters, sort, suggestions.

**Discovery filters:** genre, mood, language, country, year, runtime, rating, content type, streaming provider, availability type, region.

**Title detail:** poster, backdrop, title, original title, year, runtime, genres, synopsis, cast, director/studio, ratings, trailer, similar titles, **legal availability table**, watchlist, user rating/review, series: seasons/episodes.

**User:** sign up/login, watchlist, ratings, review history, taste profile, preference controls, region setting.

**AI Finder:** accepts natural language; returns interpreted intent, recommended titles, a short reason per title, fit score, filters used.

Examples: "Something like Interstellar but shorter." / "A psychological anime under 24 episodes." / "A funny movie for three friends." / "Emotional but not depressing."

**Other:** density toggle (Compact/Comfortable), region picker, **Surprise me**, **Suggest a title** (titles only, never links), consent banner, data-source attribution footer.

#### Movie Download and Torrent Links

WatchPilot supports external movie download URLs and torrent references as an additional movie discovery feature for distribution authorized by the copyright holder, licensed distributor, public-domain status, or applicable open licence.

The feature includes:
- Optional direct download links (`downloadLink`).
- Optional torrent URLs (`torrentLink`).
- Optional magnet links (`torrentLink`).
- External link opening from movie details pages (rendered only when the corresponding link exists).
- Admin-managed link creation, editing, and removal within the existing movie management workflow.

Existing movie discovery, AI recommendations, streaming availability, watchlists, ratings, reviews, and other MVP functionality remain unchanged.

### 3.3 Recommendation scoring (starting heuristic)

```
score = semantic_match*0.35 + genre_match*0.15 + mood_match*0.15
      + rating_signal*0.10 + popularity_signal*0.05 + user_preference*0.20
```

Not permanent. Later: collaborative filtering, embeddings, learning-to-rank, session-aware ranking, bandits. Weights live in config, not code.

### 3.4 Community

MVP: rating (1-5), short review, like/dislike, public collections. Later: following, comments, activity feed, watch parties.

### 3.5 SEO

Indexable pages: movies/anime like X, best X movies/anime, genre, mood, runtime, year, provider, curated collections. No thin auto-generated pages: each page needs a minimum of 8 titles with unique editorial intro, and is `noindex` until it qualifies.

### 3.6 Success metrics

North star: **Successful Discovery Rate** = users who select/save/watch a recommended title ÷ users who request recommendations.
Supporting: search-to-title CTR, recommendation acceptance rate, watchlist saves/session, provider click-through, 7-day return, AI query completion, time to first useful recommendation.

### 3.7 Roadmap

| Phase | Scope |
|---|---|
| 1 | Catalog, search, title pages, legal providers, watchlist, rules-based Decision Strip |
| 2 | AI Finder, mood discovery, taste profile, Hindi UI |
| 3 | Reviews, collections, social features |
| 4 | Advanced personalization, group watch |
| 5 | PWA/mobile, richer ranking intelligence |
