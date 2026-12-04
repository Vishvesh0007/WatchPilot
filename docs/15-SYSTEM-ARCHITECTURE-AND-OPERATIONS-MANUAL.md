# WatchPilot: Complete Architecture, Database, Admin & Operations Manual

> Source of truth documentation for maintaining, operating, running, and managing the WatchPilot application, its PostgreSQL database, Docker services, and Admin Panel.

---

## 1. Project Analysis & System Summary

**WatchPilot** is a lawful movie and anime discovery platform designed to help users find what to watch, where to stream it legally, and where to access authorized external movie downloads or torrents. It enforces an anti-piracy model: it does not host copyrighted media files without distribution rights, bypass DRM, proxy unauthorized streams, or link to piracy websites or unauthorized torrent sources; streaming watch links point to verified HTTPS provider pages with regional freshness timestamps, and optional admin-managed `downloadLink` / `torrentLink` fields on movies are restricted to authorized, licensed, public-domain, or open-license distribution.

### System Verification Summary
- **Framework:** Next.js 15.1.7 (App Router), React 19.0.0, TypeScript 5.7.3 strict mode.
- **Database & Storage:** PostgreSQL 16 (via Docker container `watchpilot-postgres`), Prisma ORM 7.10.0 with the `@prisma/adapter-pg` driver.
- **Cache & Ephemeral Storage:** Redis 7 (via Docker container `watchpilot-redis`), with memory fallback.
- **Authentication:** NextAuth v5 (`next-auth@5.0.0-beta.25` / Auth.js) with JWT session strategy and sliding-window idle expiry.
- **Authorization & Admin Panel:** 4-tier Role-Based Access Control (`USER`, `MODERATOR`, `EDITOR`, `ADMIN`), TOTP 2FA, staff audit logging, and 13 governance modules.

---

## 2. Complete Project Overview & Architecture

### What the Website Does
1. **Catalog & Discovery:** Users can browse, search, and filter an extensive catalog of movies, anime, and TV series by type, release year, genre, and mood.
2. **Where to Watch (Legal Availability):** For each title, users can see verified legal streaming/purchase links (e.g., Netflix, Crunchyroll, Prime Video) filtered by their selected country region.
3. **AI Recommendations:** Users can describe what they are looking for in natural language; an AI parser extracts structured intent and scores/ranks catalog candidates.
4. **User Engagement:** Users can maintain personal watchlists, rate titles (1–5 scale), write moderated reviews, and export/delete their account data (GDPR/CCPA compliant).
5. **Admin & Content Governance:** Staff members can edit metadata, manage banners, reorder homepage rails, import CSV watch links, resolve moderation reports, and configure site settings with immutable audit logs.

### System Architecture Diagram

```text
                                  User / Staff Browser
                                           │
                                           ▼
                            Next.js Middleware (src/middleware.ts)
                     [RBAC Check, 8h Idle Session Expiry, X-Robots-Tag]
                                           │
                     ┌─────────────────────┴─────────────────────┐
                     ▼                                           ▼
      Public Pages / UI Routes                      Admin Pages (/admin/*)
     (src/app/(public)/*, /login)                (Dashboard, Titles, Banners,
                                                  Availability, Moderation)
                     │                                           │
                     └─────────────────────┬─────────────────────┘
                                           │
                                           ▼
                        Backend API Route Handlers (/api/v1/*)
                 [Zod Boundary Validation, Rate Limiting, RBAC Guards]
                                           │
                                           ▼
                           Business Logic & Service Layer
                (src/modules/media/*, src/modules/ai/*, src/modules/user/*)
                                           │
                      ┌────────────────────┴────────────────────┐
                      ▼                                         ▼
            External Services Adapters                    Prisma ORM Client
     (TMDB, Jikan, JustWatch, Gemini/OpenAI)             (src/lib/db.ts)
                                                                │
                                                  pg Connection Pool (@prisma/adapter-pg)
                                                                │
                                                                ▼
                                                PostgreSQL 16 (Docker Container)
                                                  [Tables, Indexes, pg_trgm]
```

---

## 3. Tech Stack

| Part | Technology | Version | Purpose |
|---|---|---|---|
| **Frontend Framework** | Next.js (App Router) | `15.1.7` | Server-rendered pages, client components, routing |
| **UI Library** | React | `19.0.0` | Declarative UI rendering |
| **Styling & Design Tokens** | Tailwind CSS / PostCSS | `3.4.17` | Utility styling based on "Projection Booth" design tokens |
| **Icons** | Lucide React | `0.475.0` | UI iconography |
| **Backend & API** | Next.js Route Handlers | `15.1.7` | RESTful API endpoints under `/api/v1/*` |
| **Database** | PostgreSQL | `16-alpine` | Relational primary data store |
| **Database ORM** | Prisma | `7.10.0` | Schema modeling, migrations, type-safe queries |
| **PostgreSQL Driver** | `pg` + `@prisma/adapter-pg` | `8.13.3` / `7.10.0` | Connection pooling & database adapter |
| **Cache & Queue** | Redis | `7-alpine` | Fast caching & rate-limiting with memory fallback |
| **Authentication** | NextAuth (Auth.js) | `5.0.0-beta.25` | Session management, credentials provider, JWT |
| **Data Validation** | Zod | `3.24.2` | Runtime schema validation across API and forms |
| **Testing** | Vitest / Playwright | `3.0.5` / `1.50.1` | Unit tests & End-to-end browser tests |
| **Containerization** | Docker & Docker Compose | Docker v24+ | Local container orchestration for Postgres & Redis |
| **File Storage** | S3 / Cloudflare R2 | API Client | Object storage for uploaded posters/banners (*configured via env*) |

---

## 4. Project Folder Structure

```text
WatchPilot/
├── docker-compose.yml          # Container configuration for PostgreSQL and Redis
├── package.json                # Dependencies, project metadata, and npm scripts
├── tsconfig.json               # TypeScript strict compiler configuration
├── tailwind.config.ts          # Design token and theme configuration
├── .env.example                # Template for environment variables
├── .env                        # Local runtime environment variables
├── prisma/
│   ├── schema.prisma           # Single source of truth for all database models
│   ├── migrations/             # Timestamped SQL migration directories
│   │   ├── 20261007000000_init/
│   │   └── 20261007000001_search_and_constraints/
│   └── seed/                   # Database seeder scripts and fixture loaders
├── src/
│   ├── middleware.ts           # Global route guard: RBAC, 8-hour session expiry, headers
│   ├── app/                    # Next.js App Router (Pages and API routes)
│   │   ├── (public)/           # Public-facing routes (Home, Movies, Anime, Title Detail, etc.)
│   │   ├── admin/              # Staff admin portal routes (Dashboard, Titles, Banners, etc.)
│   │   ├── api/v1/             # RESTful API handlers (Admin, Me, Media, AI, Events)
│   │   ├── login/              # Authentication sign-in page
│   │   ├── layout.tsx          # Root HTML layout with providers and global styles
│   │   ├── globals.css         # Base stylesheet and theme variables
│   │   ├── sitemap.ts          # Dynamic XML sitemap generator
│   │   └── robots.ts           # Robots.txt crawler configuration
│   ├── components/             # Reusable UI elements
│   │   ├── discovery/          # Discovery rails, filter bars, sorting tabs
│   │   ├── media/              # MediaCard, MediaGrid
│   │   ├── title/              # Title hero, availability tables, cast list
│   │   ├── ui/                 # Skeletons, buttons, dialogs, density toggle
│   │   └── user/               # Watchlist buttons, rating inputs, review cards
│   ├── modules/                # Domain business logic layer
│   │   ├── media/              # Catalog querying, filtering, full-text search
│   │   ├── ai/                 # LLM intent parsing, candidate ranking, explanation
│   │   └── user/               # Watchlist, user profile, reviews, ratings service
│   ├── adapters/               # External service integrations
│   │   ├── availability/       # Domain allowlist and URL security validator
│   │   ├── metadata/           # TMDB, Jikan (MAL), and local fixtures adapters
│   │   └── llm/                # OpenAI/Gemini adapter with rule-based fallback
│   ├── config/                 # Static branding and site metadata
│   │   └── brand.ts            # Brand name, logos, legal disclaimers
│   └── lib/                    # Shared utilities
│       ├── db.ts               # PrismaClient instance with pg connection pool
│       ├── env.ts              # Zod validation for process.env
│       ├── auth.ts             # NextAuth configuration and credentials handler
│       ├── admin-auth.ts       # Admin RBAC helper and TOTP 2FA logic
│       ├── audit.ts            # Staff mutation audit logging utility
│       └── sanitizer.ts        # Input sanitization and zero-URL enforcement
└── scripts/
    └── legal-scan.sh           # Security scan asserting no prohibited piracy, DRM-bypass, stream-proxy, or unauthorized-distribution patterns exist
```

---

## 5. PostgreSQL Database Configuration

The PostgreSQL database runs in an isolated Docker container configured in [`docker-compose.yml`](file:///d:/rohit/WatchPilot/docker-compose.yml):

- **PostgreSQL Version:** `16-alpine`
- **Docker Image:** `postgres:16-alpine`
- **Docker Container Name:** `watchpilot-postgres`
- **Database Name:** `watchpilot`
- **Database Username:** `user`
- **Default Database Password:** `password` (change in production)
- **External Port:** `5432` (mapped to internal `5432`)
- **Docker Volume:** `pgdata` mapped to `/var/lib/postgresql/data`
- **Healthcheck:** `pg_isready -U user -d watchpilot` runs every 5 seconds
- **Connection URL Format:**
  ```text
  postgresql://user:<your-password>@localhost:5432/watchpilot
  ```
- **ORM:** Prisma Client `7.10.0` using PostgreSQL Adapter (`@prisma/adapter-pg`)
- **Schema File:** [`prisma/schema.prisma`](file:///d:/rohit/WatchPilot/prisma/schema.prisma)
- **Migration Engine:** Prisma Migrate (`prisma/migrations/`)
- **Seed System:** TypeScript seed runner via `tsx prisma/seed/index.ts`

---

## 6. How to Start & Manage the Database

### Start PostgreSQL & Redis
```bash
docker compose up -d
```
*What this does:* Downloads images (if not cached), creates networks and volumes, and starts `watchpilot-postgres` and `watchpilot-redis` in background detached mode (`-d`).

### Check Container Status
```bash
docker compose ps
```

### View PostgreSQL Logs
```bash
docker compose logs -f postgres
```
*(Press `Ctrl + C` to exit log stream)*

### Stop PostgreSQL & Redis
```bash
docker compose stop
```

### Restart the Database
```bash
docker compose restart postgres
```

### Shut Down Containers (Preserving Data)
```bash
docker compose down
```
*What this does:* Stops and removes containers and networks. **Your database data is preserved** in the `pgdata` volume.

### ⚠️ DANGER: Shut Down Containers and Delete All Data
```bash
docker compose down -v
```
> [!CAUTION]
> **PERMANENT DATA LOSS WARNING:**  
> The `-v` (or `--volumes`) flag removes named Docker volumes (`pgdata` and `redisdata`). **All titles, users, watchlists, ratings, and audit logs will be permanently erased.** Use this only when you explicitly intend to reset the database from scratch.

---

## 7. How to Access the Database

### Method 1 — pgAdmin 4
1. Open pgAdmin and right-click **Servers** > **Register** > **Server...**
2. In the **General** tab, set **Name:** `WatchPilot Local`
3. In the **Connection** tab, configure:
   - **Host name/address:** `localhost` (or `127.0.0.1`)
   - **Port:** `5432`
   - **Maintenance database:** `watchpilot`
   - **Username:** `user`
   - **Password:** `<your-password>` (default: `password`)
4. Click **Save** and expand `Databases` > `watchpilot` > `Schemas` > `public` > `Tables`.

### Method 2 — DBeaver Universal Database Tool
1. Click **New Database Connection** > choose **PostgreSQL**.
2. Configure settings:
   - **Host:** `localhost`
   - **Port:** `5432`
   - **Database:** `watchpilot`
   - **Username:** `user`
   - **Password:** `<your-password>`
3. Click **Test Connection ...**, then **Finish**.

### Method 3 — Command Line via Docker (`psql`)
You do not need PostgreSQL installed on your host machine; access it directly through the container:

```bash
docker exec -it watchpilot-postgres psql -U user -d watchpilot
```

#### Useful `psql` Commands
| Command | What It Does |
|---|---|
| `\l` | List all databases |
| `\dt` | List all tables in the current database |
| `\d "Media"` | Describe the schema and columns of the `Media` table |
| `SELECT id, title, type FROM "Media" LIMIT 5;` | Query catalog records |
| `SELECT id, email, role FROM "User";` | Query user accounts and roles |
| `\q` | Exit the `psql` prompt |

---

## 8. Database Tables Documentation

The database schema defines 34 models structured into logical domains:

### 8.1 Users, Authentication & Preferences

#### Table: `User`
| Column | Type | Required | PK | FK | Description |
|---|---|---|---|---|---|
| `id` | `TEXT` | Yes | Yes | No | CUID unique identifier |
| `email` | `TEXT` | Yes | No | No | Unique account email address |
| `displayName` | `TEXT` | No | No | No | Public screen name |
| `role` | `Role` (Enum) | Yes | No | No | Permission level (`USER`, `MODERATOR`, `EDITOR`, `ADMIN`), default `USER` |
| `region` | `TEXT` | No | No | No | Preferred ISO country code (e.g. `IN`, `US`) |
| `twoFactorSecret` | `TEXT` | No | No | No | TOTP base32 secret for 2FA verification |
| `createdAt` | `TIMESTAMP` | Yes | No | No | Account creation timestamp (`now()`) |
| `updatedAt` | `TIMESTAMP` | Yes | No | No | Last update timestamp |

#### Table: `UserPreference`
Stores explicit and inferred user settings (theme, density, preferred audio).
- **PK:** `id`
- **FK:** `userId` references `User(id)` ON DELETE CASCADE
- **Unique Constraint:** `(userId, key)`

---

### 8.2 Catalog & Media Metadata

#### Table: `Media`
The central catalog entity for films, anime, and television series.
| Column | Type | Required | PK | FK | Description |
|---|---|---|---|---|---|
| `id` | `TEXT` | Yes | Yes | No | Catalog ID (e.g. `movie-spirited-away-2001`) |
| `type` | `MediaType` | Yes | No | No | Content type (`MOVIE`, `ANIME_MOVIE`, `TV_SERIES`, `ANIME_SERIES`, etc.) |
| `title` | `TEXT` | Yes | No | No | English / primary display title |
| `originalTitle` | `TEXT` | No | No | No | Original Japanese / native title |
| `synopsis` | `TEXT` | No | No | No | Story overview |
| `releaseDate` | `TIMESTAMP` | No | No | No | Premiere date |
| `runtimeMinutes`| `INTEGER` | No | No | No | Total duration in minutes |
| `originCountry` | `TEXT` | No | No | No | Country of origin (e.g. `JP`, `US`) |
| `rating` | `FLOAT` | No | No | No | Aggregate rating score (0.0 to 10.0) |
| `ratingCount` | `INTEGER` | Yes | No | No | Number of community ratings (default `0`) |
| `popularity` | `FLOAT` | Yes | No | No | Popularity rank score (default `0`) |
| `posterUrl` | `TEXT` | No | No | No | 2:3 vertical cover art image URL |
| `backdropUrl` | `TEXT` | No | No | No | 16:9 widescreen backdrop image URL |
| `posterAssetId`| `TEXT` | No | No | No | Optional local Asset ID override |
| `backdropAssetId`| `TEXT` | No | No | No | Optional local Asset ID override |
| `trailerUrl` | `TEXT` | No | No | No | Official YouTube / HTTPS embed URL |
| `externalIds` | `JSONB` | No | No | No | External provider IDs (e.g. `{"tmdb": 129}`) |
| `metadata` | `JSONB` | No | No | No | Flexible extended attributes |
| `lockedFields` | `JSONB` | No | No | No | Fields protected from background scraper overwrite |
| `hidden` | `BOOLEAN` | Yes | No | No | Admin visibility switch (default `false`) |
| `search_vector`| `TSVECTOR`| No | No | No | Full-text search vector (GIN indexed) |
| `createdAt` | `TIMESTAMP` | Yes | No | No | Record creation timestamp |
| `updatedAt` | `TIMESTAMP` | Yes | No | No | Record modification timestamp |

#### Table: `Genre` & `Mood`
Taxonomy descriptors powering filters and Decision Strip.
- `Genre`: `id` (PK), `name` (Unique), `slug` (Unique)
- `Mood`: `id` (PK), `name` (Unique), `slug` (Unique)

#### Junction Tables: `MediaGenre` & `MediaMood`
- `MediaGenre`: composite PK `(mediaId, genreId)`
- `MediaMood`: composite PK `(mediaId, moodId)`, includes `weight FLOAT`

#### Tables: `Person` & `MediaCredit`
Credits for directors, voice actors, and cast.
- `MediaCredit`: composite PK `(mediaId, personId, role)`, includes `character TEXT` and `position INT`

#### Tables: `Season` & `Episode`
- `Season`: composite unique `(mediaId, number)`
- `Episode`: composite unique `(seasonId, number)`

---

### 8.3 Where to Watch & Legal Domain Verification

#### Table: `Provider`
Streaming services (e.g., Netflix, Crunchyroll, JioCinema).
- Columns: `id` (PK), `name` (Unique), `website`, `logoUrl`

#### Table: `ProviderDomain`
Approved domain allowlist (e.g., `netflix.com`).
- Columns: `id` (PK), `providerId` (FK), `domain` (Unique), `active BOOLEAN`

#### Table: `BlockedDomain`
Known pirate or file-host domain blacklist.
- Columns: `id` (PK), `domain` (Unique), `reason TEXT`

#### Table: `MediaAvailability`
Legal streaming and purchase destinations.
| Column | Type | Required | Description |
|---|---|---|---|
| `id` | `TEXT` | Yes | Primary key |
| `mediaId` | `TEXT` | Yes | FK referencing `Media(id)` |
| `providerId` | `TEXT` | Yes | FK referencing `Provider(id)` |
| `type` | `AvailabilityType` | Yes | `SUBSCRIPTION`, `RENT`, `BUY`, `FREE`, `ADS` |
| `region` | `TEXT` | Yes | Two-letter ISO country code (e.g. `IN`, `US`) |
| `url` | `TEXT` | Yes | Verified destination URL on approved provider domain |
| `quality` | `TEXT` | No | Stream quality (e.g. `HD`, `4K`) |
| `price` | `DECIMAL` | No | Rental or purchase cost |
| `currency` | `TEXT` | No | Currency code (e.g. `INR`, `USD`) |
| `source` | `TEXT` | Yes | Data provenance (`ADAPTER`, `ADMIN_CSV_IMPORT`) |
| `lastCheckedAt`| `TIMESTAMP` | Yes | Verification timestamp for freshness calculation |

---

### 8.4 User Interactions & Feedback

- **`Watchlist`:** Composite PK `(userId, mediaId)`.
- **`Rating`:** Composite unique `(userId, mediaId)`. Constrained to integers 1–5 via SQL check constraint `rating_value_check`.
- **`Review`:** User review text with `status` (`PUBLISHED`, `PENDING`, `REMOVED`).
- **`Collection` & `CollectionItem`:** Curated title collections.
- **`ContentReport`:** Flagged reviews or suggestions (`status`: `OPEN`, `RESOLVED`, `DISMISSED`).
- **`MemoryItem`:** AI conversation context memory items with confidence scores and expiry timestamps.

---

### 8.5 Administration & Governance Models

- **`AuditLog`:** Staff mutation history (`id`, `actorId`, `action`, `targetType`, `targetId`, `meta JSONB`, `createdAt`).
- **`Asset`:** Uploaded artwork records (`url`, `kind`, `alt`, `source`, `licenseNote`, `uploadedById`).
- **`Banner`:** Promotional campaigns (`slot`: `HOME_BANNER` or `RAIL_SLOT`, `linkUrl`, `assetId`, `startsAt`, `endsAt`, `active`).
- **`HomeSection`:** Homepage layout hierarchy (`type`, `title`, `position`, `visible`, `rule JSONB`).
- **`SiteSetting`:** Global key-value configurations (`key` PK, `value JSONB`, `updatedAt`, `updatedById`).
- **`LandingPage`:** Curated editorial lists with thin-content gate checks (`slug` Unique, `title`, `intro`, `seoTitle`, `published`).

---

## 9. Database Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ UserPreference : has
    User ||--o{ Watchlist : saves
    User ||--o{ Rating : rates
    User ||--o{ Review : writes
    User ||--o{ Collection : creates
    User ||--o{ MemoryItem : remembers
    User ||--o{ ContentReport : files

    Media ||--o{ MediaGenre : categorizes
    Genre ||--o{ MediaGenre : groups
    Media ||--o{ MediaMood : evokes
    Mood ||--o{ MediaMood : describes

    Media ||--o{ MediaCredit : features
    Person ||--o{ MediaCredit : performs_in

    Media ||--o{ Season : contains
    Season ||--o{ Episode : contains

    Media ||--o{ MediaAvailability : streamed_on
    Provider ||--o{ MediaAvailability : offers
    Provider ||--o{ ProviderDomain : owns

    Media ||--o{ Watchlist : listed_in
    Media ||--o{ Rating : evaluated_by
    Media ||--o{ Review : reviewed_by

    Collection ||--o{ CollectionItem : includes
    Media ||--o{ CollectionItem : placed_in

    Asset ||--o{ Banner : displays
    User ||--o{ AuditLog : performs
```

---

## 10. Data Flow Through the Website

### Example 1: User Searches for a Movie
```text
1. User types "cyberpunk anime" into search bar
   ↓
2. SearchCommand component (src/components/ui/SearchCommand.tsx) fires fetch
   ↓
3. GET /api/v1/search?q=cyberpunk+anime
   ↓
4. searchCatalog service (src/modules/media/service.ts)
   ↓
5. PostgreSQL query: Trigram matching + Full-Text Search
   SELECT * FROM "Media" WHERE "search_vector" @@ plainto_tsquery('english', $1)
   OR "title" % $1 ORDER BY similarity("title", $1) DESC
   ↓
6. PostgreSQL returns matched records
   ↓
7. Backend serializes data with Zod contract envelope
   ↓
8. Client updates state and renders MediaCard results
```

### Example 2: Staff Member Hides a Title in Admin Panel
```text
1. Staff clicks "Hide" toggle on /admin/titles
   ↓
2. PATCH request sent to /api/v1/admin/media/[id] with {"hidden": true}
   ↓
3. Next.js middleware verifies staff session cookie and role (EDITOR or ADMIN)
   ↓
4. Route handler requires requireAdminRole(req, ["EDITOR", "ADMIN"])
   ↓
5. db.media.update({ where: { id }, data: { hidden: true } })
   ↓
6. Audit log created: logAuditAction({ action: "MEDIA_UPDATE", targetId, meta: { hidden: true } })
   ↓
7. Returns 200 OK
   ↓
8. Public pages instantly filter out this title from catalog queries
```

---

## 11. Admin Panel Architecture

- **Admin Panel URL:** `http://localhost:3000/admin`
- **Admin Login URL:** `http://localhost:3000/login`
- **Dashboard URL:** `http://localhost:3000/admin`
- **Authentication System:** NextAuth session cookie + sliding-window `wp_admin_last_active` cookie.
- **Identification:** User session token contains `user.role`.
- **Permissions:** 
  - `ADMIN`: Full access to everything, including settings, providers, and user roles.
  - `EDITOR`: Full access to media, images, availability, banners, homepage, and landing pages.
  - `MODERATOR`: Access to reports queue, reviews, and user warnings/suspensions.

### Available Admin Modules
1. **`/admin` (Dashboard):** Stat counters, top searches, zero-result searches, stale availability alerts.
2. **`/admin/titles`:** Search, pagination, visibility toggle, duplicate title merge, and field locking.
3. **`/admin/titles/[id]`:** Detailed title metadata editor with 2:3 poster and 16:9 backdrop live crop previews.
4. **`/admin/titles/[id]/availability`:** Legal watch link manager with domain allowlist validation and "Recheck now".
5. **`/admin/availability`:** Streaming availability hub with bulk CSV import and row-level validation reports.
6. **`/admin/banners`:** Sponsored banners with mandatory alt text, `rel="noopener noreferrer sponsored"`, and "AD" labels.
7. **`/admin/homepage`:** Homepage section builder (reordering, toggling, rule-based custom rails).
8. **`/admin/landing-pages`:** Curated lists with SEO metadata and thin-content quality gate enforcement.
9. **`/admin/taxonomy`:** Genre and mood manager with auto-slug generation.
10. **`/admin/suggestions`:** Community title proposal inbox (Approve to import / Reject with reason code).
11. **`/admin/moderation`:** Reports queue and user discipline controls (Warn / Suspend).
12. **`/admin/imports`:** Metadata sync operations (TMDB, MAL, JustWatch) with field lock protection.
13. **`/admin/settings`:** Site branding, default region, takedown email, announcement bar, and feature flags.
14. **`/admin/audit-log`:** Immutable chronological audit trail with action filtering.

---

## 12. How to Login as Admin

### Complete Login Flow
```text
1. Staff opens http://localhost:3000/login
   ↓
2. Enters staff email (e.g. admin@watchpilot.example) and selects "ADMIN" role
   ↓
3. Submits form → signIn("credentials", { email, role, callbackUrl: "/admin" })
   ↓
4. NextAuth credentials provider checks User table in PostgreSQL
   (If user does not exist, it creates the account with role: ADMIN)
   ↓
5. JWT session token is created containing { id, email, role: "ADMIN" }
   ↓
6. User is redirected to /admin
   ↓
7. Middleware checks token role → matches ADMIN → sets 8-hour wp_admin_last_active cookie
   ↓
8. Admin Dashboard renders successfully
```

---

## 13. How to Create an Admin Account

### Method 1: Via the Web Interface (Local Development)
1. Open [`http://localhost:3000/login`](http://localhost:3000/login)
2. Enter your desired email (e.g. `yourname@yourdomain.com`).
3. Select **Role: ADMIN (Full Privileges)** from the dropdown.
4. Click **Continue**.
5. Your account is automatically provisioned in PostgreSQL with `role = 'ADMIN'`.

### Method 2: Via SQL Command (Direct in PostgreSQL)
If you have an existing user account and wish to promote them to Administrator:

```bash
docker exec -it watchpilot-postgres psql -U user -d watchpilot -c "UPDATE \"User\" SET role = 'ADMIN' WHERE email = 'yourname@example.com';"
```

---

## 14. User Roles & Permissions Matrix

| Module / Action | `USER` | `MODERATOR` | `EDITOR` | `ADMIN` |
|---|:---:|:---:|:---:|:---:|
| Browse catalog, search, filter | ✅ | ✅ | ✅ | ✅ |
| Personal watchlist & ratings (1–5) | ✅ | ✅ | ✅ | ✅ |
| Submit title suggestions & reviews | ✅ | ✅ | ✅ | ✅ |
| Access `/admin` dashboard | ❌ | ✅ | ✅ | ✅ |
| Community moderation queue (`/admin/moderation`) | ❌ | ✅ | ❌ | ✅ |
| Issue user warnings / suspensions | ❌ | ✅ | ❌ | ✅ |
| Edit title metadata & field locks (`/admin/titles`) | ❌ | ❌ | ✅ | ✅ |
| Manage watch links & CSV import (`/admin/availability`) | ❌ | ❌ | ✅ | ✅ |
| Manage banners & promos (`/admin/banners`) | ❌ | ❌ | ✅ | ✅ |
| Build homepage rails (`/admin/homepage`) | ❌ | ❌ | ✅ | ✅ |
| Manage taxonomy (`/admin/taxonomy`) | ❌ | ❌ | ✅ | ✅ |
| Trigger metadata sync jobs (`/admin/imports`) | ❌ | ❌ | ✅ | ✅ |
| Modify site settings & brand (`/admin/settings`) | ❌ | ❌ | ❌ | ✅ |
| Manage provider allowlists (`/admin/providers`) | ❌ | ❌ | ❌ | ✅ |
| View staff audit log (`/admin/audit-log`) | ❌ | ❌ | ✅ | ✅ |

---

## 15. Important API Endpoints

### Public & Discovery APIs
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/media` | None | Paginated catalog query with genre, mood, year filters |
| `GET` | `/api/v1/media/:id` | None | Detailed metadata, credits, and seasons for a title |
| `GET` | `/api/v1/search` | None | Trigram fuzzy search and full-text search |
| `GET` | `/api/v1/search/suggest` | None | Search autocomplete suggestions |
| `GET` | `/api/v1/genres` | None | List of active genres |
| `GET` | `/api/v1/moods` | None | List of active moods |
| `POST` | `/api/v1/recommendations/query` | None | Natural language AI recommendation finder |
| `POST` | `/api/v1/suggestions/title` | None / User | User-submitted title suggestion |
| `POST` | `/api/v1/takedown` | None | DMCA / copyright takedown request submission |

### User APIs
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET`, `POST` | `/api/v1/me/watchlist` | Required | Retrieve or add items to personal watchlist |
| `DELETE` | `/api/v1/me/watchlist/:mediaId` | Required | Remove item from personal watchlist |
| `GET`, `POST` | `/api/v1/me/ratings` | Required | Get user ratings or submit rating (integer 1–5) |
| `GET`, `POST` | `/api/v1/me/reviews` | Required | Submit text review (zero-URL policy enforced) |
| `GET` | `/api/v1/me/export` | Required | GDPR/CCPA machine-readable JSON data export |
| `DELETE` | `/api/v1/me/profile` | Required | GDPR/CCPA account deletion |

### Admin APIs (Protected by RBAC & Audit Logging)
| Method | Endpoint | Required Role | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/admin/dashboard` | `MODERATOR+` | Metrics, search analytics, and freshness alerts |
| `GET`, `PATCH` | `/api/v1/admin/media/:id` | `EDITOR+` | View or update title metadata and field locks |
| `POST` | `/api/v1/admin/media/:id/merge` | `EDITOR+` | Merge duplicate title into canonical target |
| `POST` | `/api/v1/admin/media/:id/availability` | `EDITOR+` | Add watch link with domain allowlist check |
| `POST` | `/api/v1/admin/availability/:id/recheck`| `EDITOR+` | Refresh freshness check timestamp |
| `POST` | `/api/v1/admin/availability/import` | `EDITOR+` | Bulk CSV import with validation report |
| `GET`, `POST`, `DELETE` | `/api/v1/admin/banners` | `EDITOR+` | Manage sponsored promotional banners |
| `GET`, `PUT` | `/api/v1/admin/home-sections` | `EDITOR+` | Reorder and toggle homepage layout sections |
| `GET`, `POST` | `/api/v1/admin/taxonomy` | `EDITOR+` | Manage genres and moods |
| `GET`, `POST` | `/api/v1/admin/suggestions` | `EDITOR+` | Approve or reject title suggestions |
| `GET`, `POST` | `/api/v1/admin/reports` | `MODERATOR+` | Review and resolve moderation reports |
| `PATCH` | `/api/v1/admin/users/:id` | `MODERATOR+` | Issue formal user warnings or suspensions |
| `GET`, `PATCH` | `/api/v1/admin/settings` | `ADMIN` | Edit brand name, region default, announcement bar |
| `GET` | `/api/v1/admin/audit-log` | `EDITOR+` | Query immutable staff mutation audit log |

---

## 16. Environment Variables Reference

All environment variables are validated by [`src/lib/env.ts`](file:///d:/rohit/WatchPilot/src/lib/env.ts):

| Variable | Purpose | Required | Example / Default |
|---|---|:---:|---|
| `DATABASE_URL` | PostgreSQL connection string | Yes | `postgresql://user:<password>@localhost:5432/watchpilot` |
| `REDIS_URL` | Redis connection string | No | `redis://localhost:6379` (memory fallback if offline) |
| `AUTH_SECRET` | NextAuth cryptographic secret | Yes | Base64 32-byte secret string |
| `AUTH_URL` | Canonical application URL | Yes | `http://localhost:3000` |
| `WATCHPILOT_OWNER_EMAIL` | Primary WatchPilot owner email (normalized) | Yes (prod) | `owner@your-domain.com` |
| `EMAIL_SERVER` | HTTPS JSON email endpoint (e.g. Resend API) | No | `https://api.resend.com/emails` |
| `EMAIL_API_KEY` | Bearer API key for `EMAIL_SERVER` | No | `placeholder` |
| `EMAIL_FROM` | Outgoing WatchPilot sender address on a verified domain | No | `WatchPilot <no-reply@your-verified-domain.com>` |
| `TMDB_API_READ_TOKEN` | TMDB API Bearer token | No | Token for external movie metadata sync |
| `JIKAN_BASE_URL` | MyAnimeList unofficial API URL | No | `https://api.jikan.moe/v4` |
| `LLM_API_KEY` | Gemini / OpenAI API key | No | API key for AI recommendation engine |
| `LLM_MODEL` | AI model identifier | No | `gemini-2.0-flash` (rules fallback if absent) |
| `STORAGE_ENDPOINT` | S3 / R2 object storage endpoint | No | Endpoint URL for image asset uploads |
| `STORAGE_BUCKET` | S3 bucket name | No | Bucket name for uploaded artwork |
| `STORAGE_ACCESS_KEY_ID` | Storage access key ID | No | Credentials for object storage |
| `STORAGE_SECRET_ACCESS_KEY`| Storage secret access key | No | Credentials for object storage |
| `STORAGE_PUBLIC_BASE_URL` | Public CDN URL for images | No | Public asset CDN URL |
| `DEFAULT_REGION` | Default ISO country code | Yes | `IN` |
| `NEXT_PUBLIC_SITE_URL` | Publicly exposed site URL | Yes | `http://localhost:3000` |

---

## 17. Step-by-Step Local Setup Instructions

### Step 1: Clone & Open the Repository
```bash
cd "d:\rohit\WatchPilot"
```

### Step 2: Install Node.js Dependencies
```bash
pnpm install
```

### Step 3: Configure Environment Variables
Verify that `.env` exists (copy from `.env.example` if needed):
```bash
cp .env.example .env
```

### Step 4: Start PostgreSQL & Redis Containers
```bash
docker compose up -d
```
Verify containers are running:
```bash
docker compose ps
```

### Step 5: Run Database Migrations
Apply all database schema definitions:
```bash
pnpm db:migrate
```

### Step 6: Seed Default Data
Seed genres, moods, approved providers, and initial catalog titles:
```bash
pnpm db:seed
```

### Step 7: Start the Development Server
```bash
pnpm dev
```

### Step 8: Access the Application
- **Public Site:** Open [`http://localhost:3000`](http://localhost:3000)
- **Admin Login:** Open [`http://localhost:3000/login`](http://localhost:3000/login) (select `Role: ADMIN`)
- **Admin Dashboard:** Open [`http://localhost:3000/admin`](http://localhost:3000/admin)

---

## 18. Database Migrations & Seeding Guide

### How to Check Migration Status
```bash
pnpm prisma migrate status
```

### How to Apply Existing Migrations
```bash
pnpm db:migrate
# Under the hood: prisma migrate dev
```

### How to Create a New Migration After Changing `schema.prisma`
```bash
pnpm prisma migrate dev --name <describe_your_change>
```

### How to Seed the Database
```bash
pnpm db:seed
# Under the hood: tsx prisma/seed/index.ts
```

### ⚠️ Destructive Database Reset
```bash
pnpm prisma migrate reset
```
> [!CAUTION]
> This command will drop the database, recreate it, apply all migrations from the beginning, and run the seed script. **All existing data will be lost.**

---

## 19. How to Manage Website Data

| Task | Recommended Method | Alternative Method | Risk Level |
|---|---|---|:---:|
| **Add / Edit Titles** | Admin Panel (`/admin/titles`) | Direct SQL (`Media`) | 🟢 Safe in Admin |
| **Hide / Publish Title** | Admin Panel (`/admin/titles`) | SQL (`UPDATE "Media" SET hidden = true`) | 🟢 Safe |
| **Add Watch Link** | Admin Panel (`/admin/titles/:id/availability`) | Bulk CSV Import | 🟢 Safe (Allowlist checked) |
| **Bulk Import Watch Links** | Admin Panel (`/admin/availability` CSV) | Seed script | 🟢 Safe (Row validated) |
| **Create Banners** | Admin Panel (`/admin/banners`) | API (`POST /api/v1/admin/banners`) | 🟢 Safe |
| **Reorder Homepage** | Admin Panel (`/admin/homepage`) | API (`PUT /api/v1/admin/home-sections`)| 🟢 Safe |
| **Moderate Reports** | Admin Panel (`/admin/moderation`) | API (`POST /api/v1/admin/reports`) | 🟢 Safe |
| **Change User Role** | Direct SQL or `/login` local test mode | SQL update | 🟡 Moderate |
| **Delete Database Records** | Soft-delete / Hide via Admin | Hard delete via SQL | 🔴 High (Cascades exist) |

---

## 20. Database Backup & Restore Guide

### 20.1 Creating a Database Backup (`pg_dump`)
Run this command from your terminal to create a full SQL dump of the PostgreSQL database:

```bash
docker exec -t watchpilot-postgres pg_dump -U user -d watchpilot -F c -b -v -f /tmp/watchpilot_backup.dump
docker cp watchpilot-postgres:/tmp/watchpilot_backup.dump ./watchpilot_backup.dump
```
Or as plain SQL:
```bash
docker exec -t watchpilot-postgres pg_dump -U user -d watchpilot > ./backup_$(Get-Date -Format "yyyyMMdd").sql
```

### 20.2 Restoring a Database Backup
To restore a plain SQL backup file into your Docker database:

```bash
docker exec -i watchpilot-postgres psql -U user -d watchpilot < ./your_backup_file.sql
```

### Best Practices:
1. **Frequency:** Take daily backups in production.
2. **Storage:** Keep backups off-site in secure cloud storage (e.g. AWS S3, Cloudflare R2), never exclusively on the same server.
3. **Verification:** Periodically restore a backup into a local test container to verify data integrity.

---

## 21. Docker Data Persistence Explained

In your [`docker-compose.yml`](file:///d:/rohit/WatchPilot/docker-compose.yml):
```yaml
volumes:
  pgdata:
```
- **What is a Docker Container?** A temporary, disposable environment running PostgreSQL.
- **What is a Docker Volume (`pgdata`)?** A dedicated storage folder managed by the Docker engine on your host hard drive that outlives the container.
- **What happens when a container stops or restarts?** The container re-mounts the `pgdata` volume; zero data is lost.
- **What happens with `docker compose down`?** The containers are removed, but the volume `pgdata` remains intact.
- **What happens with `docker compose down -v`?** The volume `pgdata` is destroyed along with all data.

---

## 22. Troubleshooting Guide

### 1. PostgreSQL Connection Failed
- **Possible Cause:** Docker container is not running or port 5432 is blocked.
- **How to Check:** Run `docker compose ps` and `docker compose logs postgres`.
- **How to Fix:** Run `docker compose up -d`. Check if another PostgreSQL service on Windows is occupying port 5432.

### 2. Port Already in Use (`bind: address already in use 5432`)
- **Possible Cause:** Local Windows PostgreSQL service is running outside Docker.
- **How to Check:** In PowerShell: `Get-Process -Name postgres` or `netstat -ano | findstr :5432`.
- **How to Fix:** Stop the local Windows PostgreSQL service in `services.msc`, or change the port in `docker-compose.yml` to `"5433:5432"` and update `DATABASE_URL` in `.env`.

### 3. Database is Empty / No Titles Showing
- **Possible Cause:** Migrations or seed script have not been executed.
- **How to Check:** Run `docker exec -it watchpilot-postgres psql -U user -d watchpilot -c "SELECT count(*) FROM \"Media\";"`.
- **How to Fix:** Run `pnpm db:migrate` followed by `pnpm db:seed`.

### 4. Admin Dashboard Returns 403 Forbidden
- **Possible Cause:** Logged-in user has role `USER` instead of `ADMIN` or `EDITOR`.
- **How to Check:** Check session role or query the database: `SELECT email, role FROM "User";`.
- **How to Fix:** Go to [`http://localhost:3000/login`](http://localhost:3000/login), select `Role: ADMIN`, and sign in again.

### 5. Watch Link Submission Rejected
- **Possible Cause:** Domain is not in the approved `ProviderDomain` allowlist or points to an insecure/unauthorized URL.
- **How to Check:** Inspect the error banner in `/admin/titles/[id]/availability`.
- **How to Fix:** Ensure destination link is HTTPS and belongs to an allowlisted provider domain (e.g. `netflix.com`, `crunchyroll.com`). Add new domains via `/admin/providers`.

---

## 23. Security & Compliance Review

| Area | Rating | Status & Observations |
|---|:---:|---|
| **Anti-Piracy Enforcement** | 🟢 Low Risk | Piracy sites, unauthorized torrent sources, DRM bypass, and unauthorized stream proxies are prohibited. Streaming links use `ProviderDomain` allowlist validation; optional movie `downloadLink`/`torrentLink` fields require authorized distribution and `BlockedDomain` checks; `scripts/legal-scan.sh` enforces CI and commit checks. |
| **Authentication (Local Mode)** | 🟡 Medium | In local development, credentials provider allows mock role selection for testing. In production, connect an OAuth or Magic-Link email provider. |
| **Authorization & RBAC** | 🟢 Low Risk | Enforced in `src/middleware.ts` and in every individual API handler via `requireAdminRole`. |
| **SQL Injection** | 🟢 Low Risk | All queries use Prisma parameterized prepared statements and tagged templates (`Prisma.sql`). |
| **Audit Logging** | 🟢 Low Risk | Every mutating administrative action records an immutable audit log entry. |
| **Input Sanitization** | 🟢 Low Risk | User reviews strictly enforce a zero-URL policy via `src/lib/sanitizer.ts`. |
| **Outbound Links (SEO/Safety)** | 🟢 Low Risk | Banners enforce `rel="noopener noreferrer sponsored"`; all external links use `noopener noreferrer`. |
| **Environment Secrets** | 🟡 Medium | Default passwords in `docker-compose.yml` (`user:password`) are intended for local dev; must be rotated for production. |

---

## 24. Production Deployment Considerations

Before deploying WatchPilot to a public server:
1. **Database Password:** Change `POSTGRES_PASSWORD` in `docker-compose.yml` and `DATABASE_URL` in `.env` to a strong random password.
2. **Auth Secret:** Generate a production `AUTH_SECRET`:
   ```bash
   openssl rand -base64 32
   ```
3. **Disable Dev Role Picker:** In `src/app/login/page.tsx`, hide the "Role (Local Test Mode)" dropdown so regular visitors cannot select their role.
4. **HTTPS & Reverse Proxy:** Place Next.js behind Nginx, Caddy, or Cloudflare with SSL certificates.
5. **Object Storage:** Configure `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, and credentials for S3 or Cloudflare R2 for user-uploaded images.
6. **Automated Backups:** Set up a cron job running `pg_dump` daily and pushing encrypted backups to an offsite cloud bucket.

---

## 25. Admin User Manual

### 1. Opening the Admin Panel
- Open your web browser and go to [`http://localhost:3000/login`](http://localhost:3000/login).
- Enter your email address, select **Role: ADMIN (Full Privileges)**, and click **Continue**.
- You will be automatically redirected to [`http://localhost:3000/admin`](http://localhost:3000/admin).

### 2. Exploring the Dashboard
- **Catalog Titles & User Counters:** View overall platform numbers.
- **Top Discovery Searches:** See what titles and genres visitors are searching for most.
- **Zero-Result Searches:** Identify catalog gaps where users searched for content not yet available.
- **Stale Availability Alerts:** If any streaming links are older than 7 days, click **Review in Availability** to refresh them.

### 3. Editing a Title & Field Locking
- Navigate to **Titles** in the left sidebar (`/admin/titles`).
- Search for any title by name.
- Click the **Edit (Pencil)** icon to open the title editor.
- Edit synopsis, rating, or poster image URL.
- **Field Locking:** Under "Protected Fields (lockedFields)", check any field (such as Synopsis) to ensure automated background sync jobs will never overwrite your manual edits.
- Click **Save Changes**.

### 4. Managing Where to Watch Links
- From `/admin/titles`, click the **legal links** chip next to any title, or visit `/admin/availability`.
- To add a link: Choose the provider (e.g. Netflix), availability type (Subscription), region (IN), and paste the direct HTTPS URL.
- Click **Verify & Add Link**. The server checks the domain allowlist and adds the link.
- To recheck an existing link: Click the **Checkmark** icon to refresh the timestamp.

### 5. Managing Banners & Promotions
- Click **Banners & Promos** (`/admin/banners`).
- Click **New Promo Banner**.
- Enter Campaign Title, select Slot (`Home Top Banner` or `Discovery Rail Slot`), and paste destination URL.
- Enter required accessibility alt text and image URL.
- Click **Publish Banner**. The banner automatically receives the mandatory **AD** badge and `rel="noopener noreferrer sponsored"` attributes.

### 6. Managing Homepage Rails
- Click **Homepage Builder** (`/admin/homepage`).
- Use the **Up** and **Down** arrows to reorder sections.
- Click the **Eye / EyeOff** icon to show or hide a section.
- Click **Save & Publish** to apply changes to the live homepage.

### 7. What You Should NEVER Do Directly in PostgreSQL
- ❌ **Do not manually delete rows from `Media`:** This can cause foreign key cascading deletions across reviews, ratings, and watchlists. Use the "Hide" toggle instead.
- ❌ **Do not manually insert unverified watch URLs in `MediaAvailability`:** Always use the Admin Panel or bulk CSV importer so allowlist validation runs.
- ❌ **Do not edit `AuditLog` rows:** The audit log must remain an immutable legal record.

---

## 26. Developer Quick Reference

```text
================================================================================
WATCHPILOT DEVELOPER QUICK REFERENCE
================================================================================
Frontend URL:           http://localhost:3000
Admin Panel URL:        http://localhost:3000/admin
Login URL:              http://localhost:3000/login
API Base URL:           http://localhost:3000/api/v1
Metrics (Prometheus):   http://localhost:3000/api/v1/metrics
Sitemap:                http://localhost:3000/sitemap.xml
Robots.txt:             http://localhost:3000/robots.txt

--------------------------------------------------------------------------------
DOCKER & DATABASE COMMANDS
--------------------------------------------------------------------------------
Start Database & Redis: docker compose up -d
Check Container Status: docker compose ps
View Database Logs:     docker compose logs -f postgres
Stop Database:          docker compose stop
Stop & Remove (Safe):   docker compose down
DANGER Wipe All Data:   docker compose down -v
Access Database CLI:    docker exec -it watchpilot-postgres psql -U user -d watchpilot

--------------------------------------------------------------------------------
APPLICATION & TESTING COMMANDS
--------------------------------------------------------------------------------
Start Dev Server:       pnpm dev
Production Build:       pnpm build
Start Production:       pnpm start
Run Typecheck:          pnpm typecheck
Run Linter:             pnpm lint
Run Unit Tests:         pnpm test
Run E2E Tests:          pnpm test:e2e
Run Legal Security Scan:bash scripts/legal-scan.sh

--------------------------------------------------------------------------------
PRISMA & MIGRATION COMMANDS
--------------------------------------------------------------------------------
Run Migrations:         pnpm db:migrate
Seed Database:          pnpm db:seed
Prisma Studio GUI:      pnpm prisma studio
Migration Status:       pnpm prisma migrate status

--------------------------------------------------------------------------------
DATABASE CONNECTION CREDENTIALS (LOCAL)
--------------------------------------------------------------------------------
Host:                   localhost
Port:                   5432
Database:               watchpilot
Username:               user
Password:               <your-password> (default: password)
Connection URL:         postgresql://user:password@localhost:5432/watchpilot
ORM:                    Prisma 7.10.0 with @prisma/adapter-pg
================================================================================
```
