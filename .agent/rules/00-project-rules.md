# Project rules (always on)

- Stack: Next.js App Router, TypeScript strict, Tailwind, Prisma 7 + PostgreSQL, Redis, Zod, Auth.js, Vitest, Playwright, pnpm.
- Modular monolith. Business logic in `src/modules`, external services in `src/adapters`, no business logic in presentational components, recommendation logic independent of UI.
- Typed API contracts; standard error envelope from `docs/09-API-SPEC.md`.
- Never fabricate metadata. Track source and freshness. Availability always has `lastCheckedAt`.
- Brand strings only from `src/config/brand.ts`.
- Build only the sprint requested; propose extra features in the plan instead of building them.
- Update docs and `docs/13-MVP-CHECKLIST.md` when behavior changes.
