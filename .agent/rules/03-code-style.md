# Code style rules (always on)

- TypeScript strict; no `any` without a comment explaining why; no non-null assertions on external data.
- Zod schemas at every boundary (API input, adapter output, LLM output, env).
- Server code never imports client-only modules; secrets never reach the client.
- Small files and pure functions for ranking and filtering, with unit tests.
- Database access only through `src/lib/db` and module repositories; parameterized queries only (raw SQL via Prisma tagged templates).
- Rate-limit public AI and form endpoints; RBAC check at the start of every admin handler; audit-log every admin write with before/after.
- Commit messages: imperative, scoped (e.g. `feat(availability): add region-aware table`).
