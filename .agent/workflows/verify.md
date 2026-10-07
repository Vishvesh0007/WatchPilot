---
description: Run all quality gates before committing
---

1. Run `pnpm lint` and fix all errors.
2. Run `pnpm typecheck` and fix all errors.
3. Run `pnpm test` and fix failures. Do not skip or delete tests to pass.
4. Run `pnpm build` and fix failures.
5. Run `sh scripts/legal-scan.sh`; any hit must be removed or justified in the plan.
6. If UI changed: start the app, open it with the browser agent, check 360px, 768px and 1280px in dark and light themes, and attach screenshots.
7. Report results as a short checklist.
