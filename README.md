# WatchPilot

Lawful movie and anime discovery platform with verified legal where-to-watch availability and an administrative content management panel.

## Quick Setup (Under 10 Commands)

```bash
# 1. Install dependencies
pnpm install

# 2. Approve dependency build scripts (Prisma/engines)
pnpm approve-builds --all

# 3. Start local PostgreSQL and Redis services
docker compose up -d

# 4. Generate Prisma client
npx prisma generate

# 5. Apply database migrations
pnpm db:migrate

# 6. Seed taxonomies and provider allowlist
pnpm db:seed

# 7. Run test and compliance verification
pnpm test && pnpm legal-scan

# 8. Start the local development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

## Development & Quality Scripts
- `pnpm dev`: Starts Next.js development server
- `pnpm build`: Compiles production bundle
- `pnpm lint`: Runs ESLint code style checks
- `pnpm typecheck`: Strict TypeScript type inspection
- `pnpm test`: Runs Vitest unit tests
- `pnpm legal-scan`: Validates codebase against piracy, DRM-bypass, stream-proxy, and unauthorized-distribution patterns
- `pnpm db:migrate`: Executes Prisma database migrations
- `pnpm db:seed`: Seeds genres, moods, and legal provider allowlists

## Architecture & Compliance Notes
- **Legal Safe Guardrail:** WatchPilot is a lawful discovery and recommendation engine. Unauthorized distribution, piracy websites, unauthorized torrent sources, DRM bypass, unauthorized video proxying, and hosting copyrighted movie files without distribution rights are prohibited. Optional admin-managed movie `downloadLink` and `torrentLink` fields must represent authorized, licensed, public-domain, or open-license distribution.
- **Tokens Only:** All styling strictly adheres to the "Projection Booth" design tokens (`src/styles/tokens.css`).
- **RBAC:** `/admin` routes require authenticated sessions with `EDITOR`, `MODERATOR`, or `ADMIN` roles.

## Admin Panel & Movie Distribution Links
- Sign in at `/login` (choose `ADMIN` or `EDITOR` in local/dev mode) and open `/admin/titles` to create, edit, or remove titles.
- For `MOVIE` titles, admins can optionally attach a `Download Link` (HTTPS URL) and/or `Torrent Link` (`.torrent` URL or `magnet:` link), which render on `/title/[id]` when present.

## Deploying to Vercel
1. Set `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `NEXT_PUBLIC_SITE_URL`, and `DEFAULT_REGION` in Vercel Environment Variables (or attach **Prisma Postgres** under Storage).
2. Run `pnpm prisma migrate deploy` against your production `DATABASE_URL`.
