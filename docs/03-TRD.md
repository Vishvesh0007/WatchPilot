# Technical Requirements (TRD)

> Part of the WatchPilot documentation set. Source of truth: this file for its topic. See `00-README.md` for the index.

## Technical architecture

### 6.1 Overview

`Next.js app → BFF/API → Recommendation service → PostgreSQL → Redis → Search → Metadata adapters → LLM provider → Availability adapter`

Modular monolith for MVP; split only when load or team boundaries justify it.

### 6.2 Frontend

Next.js App Router, TypeScript, Tailwind, Motion, React Hook Form, Zod, TanStack Query where client server-state is needed. Server rendering for SEO pages; static generation with revalidation for stable content; client components only where interaction requires.

### 6.3 Backend responsibilities

Auth, search, metadata, preferences, watchlists, ratings/reviews, recommendation orchestration, AI parsing, availability, analytics, moderation.

### 6.4 Search

MVP: PostgreSQL FTS with `pg_trgm` for typo tolerance. Indexed: title, original title, aliases, synopsis, genres, keywords, cast, director, studio, language. Ranking order: exact title → prefix → alias → semantic similarity → popularity → personal preference.

### 6.5 Recommendation pipeline

1. Parse request → 2. validate intent (Zod against Appendix A) → 3. retrieve candidates → 4. apply hard filters (region availability optional, runtime, type, avoid) → 5. compute features → 6. re-rank → 7. generate explanations → 8. return 5-12 → 9. record anonymous/session analytics.

The AI never invents titles, availability, ratings or cast. Every returned `media_id` must exist in the catalog; otherwise it is dropped.

### 6.6 Caching

Popular pages 5-30 min; suggestions 5 min; media detail 1-24 h; availability short TTL by provider freshness; candidates short TTL. Never cache private data under a shared key.

### 6.7 Authentication

Auth.js + PostgreSQL. Email magic link and OAuth, session rotation, account deletion.

### 6.8 Security

HTTPS, secure cookies, CSRF where applicable, rate limiting (strict on AI endpoints), input validation, output encoding, CSP, SSRF protection, parameterized queries via ORM, upload restrictions, abuse detection, admin RBAC, audit logs, sanitized rich text, no secrets client-side.

### 6.9 Observability and targets

Track latency, error rate, search and recommendation latency, LLM latency/cost, provider API errors, cache hit ratio, slow queries; structured logs and an error tracker.

Targets: LCP < 2.5 s (good mobile), CLS < 0.1, INP < 200 ms, search < 300 ms cached/simple, recommendation < 2.5 s including AI parsing, title page first render < 2.5 s.

### 6.10 Deployment and CI/CD

Vercel + managed PostgreSQL + managed Redis (+ hosted search later). Preview, staging, production with separate databases and secrets. Object storage only for assets you are licensed to host. Pipeline: lint → typecheck → unit → integration → build → migration check → preview deploy → production approval.

### 6.11 Legal-content architecture rule

Content is **metadata, legal streaming availability, and authorized movie distribution links**. A streaming provider link is an external destination on an allowlisted provider or an approved provider embed. Optional admin-managed movie `downloadLink` and `torrentLink` fields must enforce RBAC, audit logging, URL/magnet validation, and `BlockedDomain` checks, and must represent authorized distribution (copyright holder, licensed distributor, public domain, or open licence). No endpoint may host copyrighted files without distribution rights, proxy unauthorized video streams, create unauthorized download links, bypass DRM, scrape piracy sources, or conceal the origin of unauthorized media.
