# AI Coding Agent Rules

> Part of the WatchPilot documentation set. Source of truth: this file for its topic. See `00-README.md` for the index.

## Rules for AI coding agents

Priority: correctness → legal/safe content model → UX clarity → accessibility → performance → visual polish.

Architecture: reusable components; business logic out of presentational components; validate all external data; typed API contracts; provider integrations behind adapters; recommendation logic independent of UI; no provider-specific behavior in cards.

UI: don't copy reference logos, names, artwork or copy; avoid fake buttons and deceptive ad patterns; keep the primary action obvious; skeletons instead of layout jumps.

Data: canonicalize titles; store external IDs; track source and freshness; never fabricate metadata; timestamp availability.

AI: interprets intent and explains; cannot invent catalog records or availability; output schema-validated; recommendations reproducible from catalog data.

Security: validate every request; rate-limit public AI endpoints; RBAC on admin routes; no client-side secrets; sanitize rich text; log admin actions.

Legal: do not add features for unauthorized streaming, torrenting, direct piracy downloads, DRM bypass, or concealed download infrastructure.
