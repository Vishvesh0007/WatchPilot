# Legal, Privacy, Risks and Decisions

> Part of the WatchPilot documentation set. Source of truth: this file for its topic. See `00-README.md` for the index.

## Legal, privacy and compliance

- **Content:** no unauthorized distribution of any kind (the legal boundary in 02-PRD.md). Moderation rejects download/torrent links and unknown-domain links in all user-generated content. Provide a takedown/contact process for rights holders.
- **Data sources:** follow each provider's terms; display required attribution in the footer; confirm commercial-use licensing before launch (D1, D2).
- **Privacy (India):** treat the Digital Personal Data Protection Act, 2023 as a design baseline: purpose-limited collection, consent for personalization, deletion and export, a grievance contact. Have counsel confirm obligations before launch.
- **Cookies/consent:** consent banner; analytics only after consent where required.
- **Region:** user-chosen region, never precise location.
- **Ads (if added):** 07-DESIGN-SYSTEM.md (Ads and promotions).

## Risks and open items

| Risk | Mitigation |
|---|---|
| Availability data for India is incomplete or stale | Show freshness; fold stale rows; "Confirm on provider's site"; never guess |
| Metadata/provider licence terms restrict commercial use | Adapter pattern; confirm terms before launch (D1/D2); have a fallback source |
| Users expect unauthorized download links (reference-site audiences) | Clear "Where to watch" framing; Suggest-a-title flow; optional admin-managed `downloadLink`/`torrentLink` on movies strictly limited to authorized, licensed, public-domain, or open-license distribution; no piracy workaround features |
| LLM cost/latency | Cache parsed intents; rules-based fallback; rate limits |
| Thin SEO pages | Quality gate and `noindex` until threshold |
| Hindi typography/rendering issues | Noto Sans Devanagari in font stack; test early |

Open: final brand name; Hindi UI timing; monetization (yes/no); exact availability data vendor.

## Decisions made in this version

These were open questions in earlier drafts. Defaults are chosen so work can start; each is reversible.

| # | Decision | Default chosen | Revisit when |
|---|---|---|---|
| D1 | Metadata source | TMDB (movies/TV) + Jikan/AniList (anime) behind adapters | Before launch: confirm commercial-use terms and attribution rules |
| D2 | Availability source | TMDB watch-provider data (JustWatch-powered, attribution required) behind an adapter | Before launch: confirm region coverage for IN and licence terms |
| D3 | Launch region | India (`IN`), region picker from day one | Phase 3 |
| D4 | UI language | English UI; Hindi and other-script *content* supported from MVP; Hindi UI in Phase 2 | After first traffic data |
| D5 | Brand name | WatchPilot as placeholder; no brand strings hard-coded (use `config/brand.ts`) | Before public launch |
| D6 | Design direction | "Projection Booth" (replaces violet "Cinematic Dark") | Design review |
| D7 | Canonical intent schema | The JSON Schema in Appendix A | n/a |
| D8 | Search for MVP | PostgreSQL FTS + `pg_trgm`; move to Meilisearch/Typesense when catalog > ~100k titles or relevance complaints | Load/relevance review |
