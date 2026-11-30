# Reference Design & UX Analysis (v0.2)

> Revised after re-reviewing four full-page screenshots of the two reference sites. This document analyzes **layout and interaction patterns only**. The reference sites are download portals for unauthorized copies; that function, their branding, copy, mirror-domain scheme and ad model are explicitly out of scope (see section 6).

## 1. Reference A: dense catalog portal (HDHub-style)

### Information architecture observed

`Logo + utility links → poster marquee strip → content-bucket nav (Bollywood / Hollywood / Hindi Dubbed / South / Web Series / 18+ / Genres / More) → always-visible search → notice banner → "Latest Releases" grid → numbered pagination → footer`

### What it does well

| Pattern | Why it works | How we adopt it |
|---|---|---|
| Poster marquee strip at top | Instant sense of "what's new" before any scrolling | `TrendingStrip`: one row of 12-16 posters, horizontally scrollable, no autoplay |
| Content-bucket nav (language/region/type) | Users in India browse by language and region first | First-class `language` and `region` filters, exposed as nav buckets, not buried in a filter drawer |
| 5-column grid, ~25 titles per page | High scan speed for repeat users | "Compact" density mode (see 07-DESIGN-SYSTEM.md, Layout) |
| Always-visible search | Search is the dominant behavior | Persistent `SearchCommand` in header, `/` shortcut |
| Numbered pagination with jump to last page | Predictable, SEO-friendly | Keep numbered pagination on catalog pages; infinite scroll only on rails |
| Status markers in titles (`[EP-11 Added]`, `ALL Episodes`, `Season 5`) | Series users want to know "is there something new" | Structured `episode_status` badge on series cards |

### What it does badly (do not copy)

- **Titles are filenames.** Cards carry strings like `WEB-DL [Hindi (DD5.1) & English] 4K 1080p 720p & 480p Dual Audio [x264/10Bit-HEVC]`. Unscannable and hostile to screen readers. Replace with structured chips (`Hindi`, `English`, `Series`, `S5`).
- **Detail page is a wall of download buttons**, mixed with ad tiles and a WhatsApp/Telegram promo, followed by 70+ comments. Primary action is not identifiable.
- **Deceptive affordances.** Banner ads styled like action buttons, a "fake copies" warning that implies domain churn.
- **Page depth.** The detail page is roughly 25 screens tall; the useful information fits in 3.

## 2. Reference B: modern dark catalog (OlaMovies-style)

### Information architecture observed

`Logo → centered search with "/" hint → theme toggle / account / notifications → primary nav (Home, Movies, TV Series, TV Shows, Collections ▾, Quality ▾, IMDb Top 250, Years ▾, Request, FAQ) → page title with live counts → sort tabs (Recent / Most viewed / Trending / Random) + time-range + status filter → 4-column card grid → numbered pagination → footer with recent comments`

Detail: `cinematic backdrop → poster overlaid on hero → breadcrumb → posted-time + views → primary action + Trailer + IMDb chip → collapsible Tags / Story & details → main data table → changelog → help panel → related → Random Posts`; right rail: `Categories (searchable, with counts) → Browse tags (searchable, grouped Genre/Language) → Trending this week → All-time popular`.

### What it does well

- **Sort tabs as a first-class control** (Recent / Most viewed / Trending / Random). "Random" is a strong decision-fatigue feature; we keep it and rename it **Surprise me**.
- **Page header with live counts** ("3,656 titles in 4K UHD…") gives a sense of catalog scale. Adopt as "12,480 titles, 214 added this week".
- **Searchable sidebar taxonomies with counts** (categories, tags) are an efficient filter model for power users.
- **Collapsible Story/Tags blocks** keep the hero compact while keeping depth available.
- **Badge system on posters** (corner badges for quality and source, bottom label for category). Adopt the *position logic*: one badge top-left, one top-right, one label bottom-left.
- **Trending this week / All-time popular** rails give two different "what's good" answers.
- **Cinematic hero with overlaid poster** is the strongest detail-page pattern in either reference.
- **Table with a proportional bar** for size, a good idea for comparing numeric attributes at a glance. We repurpose it for *price* and *fit score*.
- **Light/dark toggle** in the header.

### What it does badly (do not copy)

- **Floating third-party ad cards overlap the content grid and sidebar** (a sticky "Download Now" promo repeatedly covers poster cards and the Categories list in the screenshots). This destroys scannability and is the single biggest UX failure on the page.
- **Card titles are 150+ character filenames** (resolution, codec, audio profile, subtitles).
- **Mirror-domain notices** in the footer ("active domain", "temporary", "mirror").
- **Admin-style comments surfaced as social proof.**
- **Download table is 15 near-identical rows** distinguished only by codec/size; no recommendation, no "best choice".

## 3. Synthesis: what the new product takes from each

| Need | From A | From B | Our decision |
|---|---|---|---|
| Fast scan | 5-col dense grid | 4-col rich cards | Two density modes, user-switchable, persisted |
| Entry points | Language/region buckets | Sort tabs, Years/Collections menus | Header nav buckets + sort tabs |
| Detail hero | Not useful | Backdrop + overlaid poster | Adopt, add Fit meter |
| Primary action | (unclear) | Download button | **Where to watch** (legal providers) + Trailer + Save |
| Data table | File list | Quality table | **Availability table** (provider, type, price, audio, region) |
| Sidebar | none | Categories / tags / trending / popular | Adopt as `DiscoveryRail`, collapses to drawer < 1024px |
| Decision support | none | "Random" | **Decision Strip**: mood + time + one confident pick (our differentiator) |
| Monetization | Aggressive | Aggressive | Labeled, non-overlapping, never in grid (07-DESIGN-SYSTEM.md, Ads and promotions) |

## 4. Information architecture (new)

```
Header (logo, SearchCommand, Surprise me, theme, account)
Nav buckets: Home · Movies · Series · Anime · Language ▾ · Mood ▾ · Collections ▾ · Year ▾
Decision Strip (mood chips + time available + "Find me something")
Trending strip (posters)
Catalog grid + sort tabs + filter chips + numbered pagination
Footer (legal, attribution for metadata sources, contact)
```

Detail page:

```
Backdrop hero → poster + title + metadata chips + Fit meter
Actions: [Where to watch] [Trailer] [Save] [Rate]
Where to watch (availability table, region-aware, freshness timestamp)
Story & details (collapsible) → Cast & crew → Seasons/episodes (series/anime)
Similar titles rail → Reviews
Right rail: Trending this week · Popular · Because you viewed this
```

## 5. Page-density targets

| Viewport | Compact | Comfortable |
|---|---|---|
| ≥1536px | 7 columns | 6 columns |
| 1280-1535px | 6 | 5 |
| 1024-1279px | 5 | 4 |
| 768-1023px | 4 | 3 |
| <768px | 3 | 2 |

Default is Comfortable for new users; Compact is a header toggle, remembered locally.

## 6. Explicit exclusions (legal)

Not carried over from either reference: unauthorized download/piracy links or walls of release-group download buttons (authorized admin-managed Download/Torrent links on movie detail pages are governed by `02-PRD.md`); file sizes, codecs, release-group naming; Telegram/WhatsApp "join" funnels; mirror/alternate-domain handling; "request a title" for pirated files (replace with "Suggest a title for the catalog"); third-party installer/browser ads; any logo, name, artwork or copy.

## 7. UX principle

Density is a means, not the goal. Both references optimize for items per screen. This product optimizes for **time to a confident choice**: the Decision Strip, Fit meter and "why this" line are placed above the grid on purpose.
