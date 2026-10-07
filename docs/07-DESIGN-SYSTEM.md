# Design System (v0.2)

## 1. Direction: "Projection Booth"

The earlier "Cinematic Dark Discovery" spec (violet accent on purple-charcoal) is replaced. Violet-on-dark is the default look of most AI and SaaS products and says nothing about film. The new direction borrows from the physical cinema: a dark auditorium, warm marquee bulbs, ticket stubs.

**One memorable element:** the **Decision Strip** (mood + time + a single confident pick) and its **Fit meter**, a ticket-stub-shaped score. Everything else stays quiet so posters carry the color.

Principles:

1. **Posters are the color.** UI chrome is neutral and dark; the only saturated UI color is the amber accent, used for the primary action and the Fit meter.
2. **Structure replaces filenames.** Anything the references showed as a long string becomes chips with fixed slots.
3. **Density is user-chosen.** Compact (portal-like) and Comfortable (modern catalog) modes.
4. **Ads and promos never share space with titles.**
5. **Decide first, browse second.** The Decision Strip sits above the grid on Home.

## 2. Color tokens

```css
:root {
  /* surfaces: blue-black, not purple */
  --bg:          #0E1116;
  --surface:     #151922;
  --surface-2:   #1D2230;
  --surface-3:   #272D3E;
  --border:      rgba(242,240,234,.09);
  --border-strong: rgba(242,240,234,.18);

  /* text: warm off-white */
  --text:        #F2F0EA;
  --muted:       #9AA3B5;
  --faint:       #6B7487;

  /* brand */
  --accent:      #F2B544;   /* marquee amber: primary action, Fit meter, focus ring */
  --accent-ink:  #1A1306;   /* text on accent */
  --cue:         #5FA8FF;   /* links, info, trailer */

  /* availability types (also used in table + filters) */
  --av-subscription: #3CCBA0;
  --av-rent:         #B58CFF;
  --av-buy:          #FF8A7A;
  --av-free:         #7BD66B;
  --av-ads:          #8EA0B8;

  /* status */
  --success: #3CCBA0;
  --warning: #FF8F3D;
  --danger:  #EF5B6B;
}

:root[data-theme="light"] {
  --bg: #F6F4EE;  --surface: #FFFFFF;  --surface-2: #EFEBE2;  --surface-3: #E4DFD3;
  --border: rgba(14,17,22,.10);  --border-strong: rgba(14,17,22,.22);
  --text: #14171E;  --muted: #5A6375;  --faint: #8A92A3;
  --accent: #B9770E;  --accent-ink: #FFFFFF;  --cue: #1F6FD6;
}
```

Contrast rules: body text on `--bg` and `--surface` must be ≥ 4.5:1; `--muted` is for metadata ≥ 14px only; `--accent-ink` on `--accent` ≥ 7:1. Availability colors are never the only signal; always paired with a text label.

Default theme follows `prefers-color-scheme`; the header toggle overrides and persists.

## 3. Typography

| Role | Family | Fallback | Notes |
|---|---|---|---|
| Display (hero titles, page titles, Decision Strip) | Bricolage Grotesque | system-ui | Variable; use width/weight for personality on hero titles |
| UI + body | Instrument Sans | system-ui | 400/500/600 |
| Indic scripts | Noto Sans Devanagari | sans-serif | Required: many titles/synopses are Hindi |
| Numbers | UI family with `font-variant-numeric: tabular-nums` | | Runtime, rating, price, episode counts |

Scale (rem, 1.2 ratio): 0.75 / 0.875 / 1 / 1.125 / 1.35 / 1.65 / 2 / clamp(2.25, 5vw, 4.5).
Card title 14-15px/500, 2-line clamp. Metadata 12-13px. Synopsis line length ≤ 70 characters, line-height 1.6.
Sentence case everywhere; no all-caps labels except badges of ≤ 4 characters (`4K`, `HDR`).

## 4. Spacing, radius, elevation

- Spacing base 4px; common steps 8 / 12 / 16 / 24 / 40 / 64.
- Radius by hierarchy, not one value: poster 10px, card container 12px, button 10px, input 12px, chip 999px, dialog 18px.
- Elevation: borders first (`--border`), shadow only on overlays (menus, dialogs, Decision Strip result). No glow, no gradient washes.

## 5. Layout

- Container max 1440px, side padding 16 (mobile) / 24 (tablet) / 32 (desktop).
- Catalog + rail: `grid-template-columns: minmax(0,1fr) 320px` ≥ 1280px; rail becomes a drawer below.
- Detail: main column + 320px rail; hero is full-bleed.
- Column counts per density mode: see `01-DESIGN-ANALYSIS.md` section 5.

### Home wireframe

```
┌────────────────────────────────────────────────────────────┐
│ logo   [ Search movies, anime, series…      / ]  ☾  Sign in │
│ Home  Movies  Series  Anime  Language▾  Mood▾  Year▾        │
├────────────────────────────────────────────────────────────┤
│ DECISION STRIP                                              │
│  I feel [funny][tense][emotional][light]  I have [90m][2h][any]
│  [ Find me something ]        → one pick + "why this" + Fit │
├────────────────────────────────────────────────────────────┤
│ Trending this week  ▢▢▢▢▢▢▢▢▢▢▢▢ →                          │
├────────────────────────────────────────────────────────────┤
│ Recent · Most viewed · Trending · Surprise me   [filters]   │
│ ┌──┐┌──┐┌──┐┌──┐┌──┐┌──┐        ┌ Rail ───────────────┐    │
│ │  ││  ││  ││  ││  ││  │        │ Genres (with counts)│    │
│ └──┘└──┘└──┘└──┘└──┘└──┘        │ Languages           │    │
│  …                                │ Trending · Popular  │    │
│  ‹ 1 2 3 … 200 ›                  └─────────────────────┘    │
└────────────────────────────────────────────────────────────┘
```

## 6. Components

### 6.1 MediaCard (structured, replaces filename titles)

```
┌─────────────────────┐
│ [4K]          [HDR] │   top-left: one format badge; top-right: one source/status badge
│       POSTER        │
│ Hindi              ◔│   bottom-left: language label; bottom-right: Fit meter (signed-in or query)
├─────────────────────┤
│ Title (2 lines max) │
│ 2026 · Movie · 2h04 │
│ ★ 8.2    S2 · EP 11 │   series: season/episode status chip
│ [Subscription] [Rent]│   availability type chips (region-aware, max 2 + "+n")
└─────────────────────┘
```

Rules: max 2 badges on the poster; max 2 availability chips; never print codec, bitrate or file size; alt text = `"{title} poster"`; hover (pointer devices only) lifts 2px and reveals a "Save" icon, nothing else.

Compact mode hides the availability chips row and shrinks metadata to one line.

### 6.2 Decision Strip

- Mood chips (single select), time chips (30 / 90 / 120 / any), and an optional free-text field ("or describe it").
- Result appears inline, not as a page change: poster, title, 1-2 sentence reason, Fit meter, `[Where to watch]` `[Another pick]` `[Not interested]`.
- "Another pick" never repeats within the session.
- If no verified catalog match exists, say so and relax one constraint, naming which.

### 6.3 Fit meter

Ticket-stub shaped (notch on the left edge), shows `92% fit` in tabular numerals. Amber fill. Shown only when computed from a real query or taste profile; never fabricated on anonymous browsing. Tooltip/tap reveals the top two reasons ("Short runtime", "Similar to Interstellar").

### 6.4 Availability table (replaces the reference download table)

| Provider | Type | Quality | Audio | Price | |
|---|---|---|---|---|---|
| Provider A | `Subscription` | HD | Hindi, English | Included | [Watch] |
| Provider B | `Rent` | 4K | English | ₹99 | [Rent] |

- Region selector above the table (defaults from account setting, then locale; precise location is never requested).
- Rows grouped: Subscription → Free/Ads → Rent → Buy.
- Each row shows "Checked 3 h ago"; rows older than the freshness threshold are collapsed under "May be outdated".
- Links open the provider's official page with `rel="noopener noreferrer"`.
- Empty state: "Not available to stream in India right now. Save it and we'll tell you when it is."
- A proportional bar (borrowed from the reference's size column) may show relative **price** in the Rent/Buy group.

### 6.5 Detail hero

Full-bleed backdrop (darkened with a bottom scrim for text contrast ≥ 4.5:1), poster overlapped by 48px, breadcrumb (`Movies › Hollywood › Title`), title, metadata chips, Fit meter, actions: `[Where to watch]` (primary, amber) · `[Trailer]` (secondary) · `[Save]` · `[Rate]`. On mobile the poster stacks above the title and actions become a sticky bottom bar.

### 6.6 Other modules (from TRD list)

`SearchCommand` (`/` focuses; suggestions with posters; recent searches), `FilterBar` (chips, horizontally scrollable on mobile, "All filters" drawer), `SortTabs` (Recent / Most viewed / Trending / Surprise me), `TrendingStrip`, `DiscoveryRail` (searchable genre/language lists with counts, collapses to a drawer), `RecommendationRail`, `ProviderList`, `RatingWidget` (1-5), `ReviewList`, `WatchlistButton`, `Pagination` (numbered, jump to last), `Skeletons`, `RegionPicker`, `ConsentBanner`.

## 7. Motion

- Respond to action: filter chip press, Save toggle, drawer open, Decision Strip result reveal (one 240ms transition).
- One orchestrated moment per page load: the trending strip fades in left to right (≤ 400ms total). No per-section entrance animations.
- Hero backdrop crossfade only on carousels the user advances.
- No parallax. `prefers-reduced-motion`: all transitions become instant opacity changes.
- Skeletons match final layout dimensions to prevent CLS.

## 8. Accessibility

WCAG 2.2 AA. Visible 2px amber focus ring with 2px offset; full keyboard path for search, filters, cards, table and dialogs; semantic heading order; table uses real `<table>` with headers; chips are buttons or links, not spans; Fit meter has a text equivalent; drag-free interactions; touch targets ≥ 44px; announce Decision Strip results via `aria-live="polite"`; language attributes set on Hindi/other-script text.

## 9. Ads and promotions

Monetization is optional and secondary.

- Allowed slots: one banner between the trending strip and the catalog; one rail slot below "Popular"; both labeled "Advertisement" and visually separated by a border and a different background.
- **Forbidden:** overlays or sticky floaters over content, interstitials, ads inside the card grid styled as cards, buttons that look like site actions, app-install or browser-install prompts, autoplay audio/video.
- Ads must not shift layout after load (reserved slot height).

## 10. Content voice

Plain verbs, sentence case, one job per element.

| Element | Copy |
|---|---|
| Primary action | Where to watch |
| Request flow | Suggest a title (never "Request download") |
| Save | Save / Saved |
| No results | "No titles match 'x'. Try fewer filters or check the spelling." |
| Provider stale | "Availability last checked 3 days ago. Confirm on the provider's site." |
| Error | State what failed and the next step; do not apologize |

## 11. Tailwind mapping (starting point)

```ts
// tailwind.config.ts (excerpt)
theme: { extend: {
  colors: {
    bg: 'var(--bg)', surface: 'var(--surface)', 'surface-2': 'var(--surface-2)',
    'surface-3': 'var(--surface-3)', text: 'var(--text)', muted: 'var(--muted)',
    accent: 'var(--accent)', 'accent-ink': 'var(--accent-ink)', cue: 'var(--cue)',
  },
  borderRadius: { poster: '10px', card: '12px', ctl: '10px', field: '12px', dialog: '18px' },
  fontFamily: {
    display: ['var(--font-display)', 'system-ui', 'sans-serif'],
    sans: ['var(--font-ui)', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'],
  },
}}
```

## 12. Acceptance checklist for any UI PR

- [ ] Uses tokens only; no raw hex in components
- [ ] Card shows no filename-style strings
- [ ] No provider URL rendered without region + last-checked
- [ ] Works at 360px, 768px, 1280px, 1536px in both density modes
- [ ] Keyboard and reduced-motion verified
- [ ] No overlapping or sticky promotional element
- [ ] Skeleton, empty, error states present
