# Database Schema

> Part of the WatchPilot documentation set. Source of truth: this file for its topic. See `00-README.md` for the index.

## Data model (PostgreSQL + Prisma)

### 7.1 Decisions

One canonical `Media` per title, external IDs in JSONB. Availability is separate from media (type × provider × region). Provider is region-less; region lives on availability. Language and origin country are first-class, indexed. Memory is separate from preferences (needs consent, confidence, deletion).

### 7.2 Schema

**The canonical schema is `prisma/schema.prisma`** (includes admin/CMS models). Do not duplicate it here; change the file, then update this prose.

(Compact formatting above is for readability; run `prisma format` in the repo.)

Additional indexes via raw SQL migration: `tsvector` column + GIN index on `Media`; `pg_trgm` GIN on `title` and `MediaAlias.alias`.
