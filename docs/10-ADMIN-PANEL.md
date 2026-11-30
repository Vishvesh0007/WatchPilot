# Admin Panel & Content Management

> Part of the WatchPilot documentation set. Source of truth: this file for its topic. See `00-README.md` for the index.

## Admin panel and content management

The admin panel lets staff manage everything on the site without code changes: titles, pictures, links, banners, curated lists, homepage layout, moderation and settings. It lives at `/admin`, is separate from the public UI, and is protected by login + role checks.

### 9B.1 Roles

| Role | Can do |
|---|---|
| ADMIN | Everything, including users, roles, settings, provider allowlist, deletion |
| EDITOR | Add/edit titles, images, collections, homepage rails, banners, SEO pages; cannot manage users or settings |
| MODERATOR | Review reports, reviews, suggestions; hide/remove user content; cannot edit catalog |

Every write is recorded in `AuditLog` (who, what, before/after). Admin accounts require 2FA; sessions expire after 8 hours idle; `/admin` is excluded from search indexing and rate-limited.

### 9B.2 Modules

| Module | What you can do |
|---|---|
| **Dashboard** | Counts (titles, users, reports), top searches, searches with zero results, stale availability alerts |
| **Titles** | Search, create, edit, merge duplicates, hide/unhide; edit synopsis, genres, moods, languages, cast, runtime, and optional authorized movie `Download Link` / `Torrent Link` fields; lock fields so automatic imports don't overwrite your edits; view source and last-imported time |
| **Images** | Replace poster, backdrop, logo, gallery stills per title (see 9B.3); crop presets (2:3 poster, 16:9 backdrop); alt text required |
| **Where to watch** | Add/edit/expire availability rows: provider, type, region, price, quality, audio, link (see 9B.4); bulk CSV import; "recheck now" |
| **Providers** | Manage provider list, logos, and the allowed-domain list |
| **Homepage builder** | Reorder and toggle sections (Decision Strip, trending strip, rails, anime section); pick titles for a rail manually or by rule (genre/language/year); schedule start/end dates |
| **Collections and landing pages** | Create curated lists (e.g. "Best psychological anime"), write the intro text, set the SEO title/description, publish only when it meets the quality gate (8+ titles, unique intro) |
| **Banners and promos** | Upload banner image + alt text + destination link; choose one of the two allowed slots; start/end dates; label "Advertisement" is added automatically and cannot be removed |
| **Taxonomy** | Genres, moods, languages: names, slugs, display order, icons |
| **Suggestions inbox** | Titles users suggested; approve to start an import, reject with reason |
| **Moderation** | Reports queue, reviews (publish/hide/remove), users (warn/suspend); auto-flagged items containing links |
| **Site settings** | Brand name/logo, default region, footer links and attribution text, contact/takedown email, announcement bar, feature flags (AI finder on/off, density default) |
| **Imports** | Run/schedule metadata imports, see job history and errors |
| **Audit log** | Searchable history of all admin actions |

### 9B.3 Images: what is allowed

- **Allowed:** images served by the licensed metadata source (hotlinked with required attribution), images you own or have licensed, and uploaded banner/editorial art.
- **Storage:** uploads go to object storage (S3-compatible or Cloudflare R2) via signed URLs; accepted types JPEG/PNG/WebP/AVIF; max 5 MB; server re-encodes and strips metadata; virus/type check; auto-generated responsive sizes; delivered through a CDN.
- **Required fields:** alt text, source (`provider` | `owned` | `licensed`), and for `licensed` a licence note. Images without a source cannot be published.
- **Not allowed:** screenshots or stills taken from pirate/download sites, and any image whose rights you can't state.

### 9B.4 Links: what is allowed

- **Watch links** must belong to a provider in the allowed-domain list (ADMIN-managed). The form validates: HTTPS, domain on the list, URL normalized, not a redirector or shortener, region chosen, type chosen. Anything else is rejected with the reason.
- **Movie Download and Torrent Links** (managed within the existing movie creation and editing workflow—no separate management dashboard):
  - **Download Link (`downloadLink`)**: Direct external movie download URL. Optional field. Editable and removable independently by authorized administrators (`EDITOR` / `ADMIN`).
  - **Torrent Link (`torrentLink`)**: Supports `.torrent` URLs and `magnet:` links. Optional field. Editable and removable independently by authorized administrators (`EDITOR` / `ADMIN`).
  - **Authorization & safety constraints**: Exposed and managed for movies only; links must represent distribution authorized by the copyright holder, licensed distributor, public-domain status, or applicable open licence; validated against `BlockedDomain` and prohibited piracy/file-host patterns; protected by existing admin authentication, RBAC (`EDITOR` / `ADMIN`), Zod validation, and `AuditLog`.
- **Banner/promo links** may point to external sites but cannot point to piracy websites, unauthorized download/torrent sources, or blocked file-host domains; domains are checked against `BlockedDomain`, and each banner link is saved with `rel="noopener noreferrer sponsored"`.
- **Footer/menu links** (About, Contact, Terms, social) are free-form but admin-only and logged.

### 9B.5 Additional data models

Models for admin/CMS (`Asset`, `Banner`, `HomeSection`, `SiteSetting`, `LandingPage`, `ProviderDomain`, `BlockedDomain`) are defined in `prisma/schema.prisma`.

Also add to `Media`: `lockedFields Json?` (fields protected from import overwrite), `hidden Boolean @default(false)`, `posterAssetId`, `backdropAssetId` (optional, override the source image), and nullable `downloadLink String?` / `torrentLink String?` fields (exposed and managed for movies only).

### 9B.6 Admin API (all require role check + audit log)

| Method | Path | Role |
|---|---|---|
| GET/POST/PATCH/DELETE | `/admin/media`, `/admin/media/:id` | EDITOR+ (DELETE: ADMIN) |
| POST | `/admin/media/:id/merge` | EDITOR+ |
| POST | `/admin/assets/upload-url` | EDITOR+ (returns signed upload URL) |
| POST | `/admin/assets` | EDITOR+ (register asset after upload; validates fields) |
| POST/PATCH/DELETE | `/admin/media/:id/availability` | EDITOR+ (validates domain allowlist) |
| POST | `/admin/availability/import` | EDITOR+ (CSV) |
| GET/POST/PATCH/DELETE | `/admin/providers`, `/admin/provider-domains`, `/admin/blocked-domains` | ADMIN |
| GET/POST/PATCH/DELETE | `/admin/banners` | EDITOR+ |
| GET/PUT | `/admin/home-sections` | EDITOR+ |
| GET/POST/PATCH | `/admin/landing-pages` | EDITOR+ |
| GET/POST | `/admin/suggestions`, `/admin/suggestions/:id/approve|reject` | EDITOR+ |
| GET/POST | `/admin/reports`, `/admin/reports/:id/resolve` | MODERATOR+ |
| PATCH | `/admin/reviews/:id` (publish/hide/remove) | MODERATOR+ |
| GET/PATCH | `/admin/users`, `/admin/users/:id/role` | ADMIN |
| GET/PUT | `/admin/settings` | ADMIN |
| POST/GET | `/admin/imports` | EDITOR+ |
| GET | `/admin/audit-log` | ADMIN |

### 9B.7 Admin UI requirements

- Table-based layout with search, filters, bulk actions, and inline status chips; desktop-first but usable on tablet.
- Every form shows validation errors next to the field; destructive actions need a confirmation dialog; unsaved-changes warning.
- Image fields show a live preview in the poster and backdrop crops and block saving without alt text.
- Draft/publish for titles, collections, landing pages and banners; changes go live only on Publish; "Preview" opens the public page with the draft applied.
- Uses the same design tokens as the public site (07-DESIGN-SYSTEM.md), plus dense table styles.
- Accessible (keyboard, labels, focus rings) at the same AA target.

### 9B.8 Build choice

Build the admin as a protected route group inside the Next.js app (shared auth, types and components). A headless CMS (Payload, Directus or Strapi) is a valid shortcut for banners, pages and uploads, but the title, availability and moderation modules should stay custom so the legal rules in 10-ADMIN-PANEL.md (image and link rules) are enforced in your own code.
