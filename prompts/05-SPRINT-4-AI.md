# Sprint 4: AI Finder

Paste this after the master prompt (`00-ANTIGRAVITY-MASTER-PROMPT.md`) has been accepted and the previous sprint is reviewed.

```text
SPRINT 4: AI FINDER AND PERSONALIZATION
Goal: natural-language discovery that is explainable, schema-validated and grounded in the catalog.

Build:
1. LLM adapter interface (src/adapters/llm) with one provider implementation chosen via env; structured output for intent; timeouts; cost/latency logging.
2. POST /api/v1/recommendations/query per docs/09-API-SPEC.md. Pipeline from docs/03-TRD.md: parse -> validate against schemas/movie-discovery-intent.schema.json with Zod (retry once, then rules-based fallback) -> retrieve candidates -> hard filters (type, runtime, language, avoid, optional region availability) -> ranking features -> re-rank with the weights in config -> explanations (1-2 sentences, never revealing hidden reasoning) -> return 5-12 items with fit_score and filters used.
3. Hard rule: every media_id must exist in the catalog; drop anything else. Never state availability unless the availability row is fresh.
4. Memory per docs/05-MEMORY-SPEC.md: explicit preferences, behavioral signals with decay (half-lives in docs), session context. Precedence order as documented. Never store sensitive attributes.
5. Upgrade the Decision Strip to optionally use the free-text field via the AI endpoint, falling back to the rules-based path if the AI is off or fails.
6. Fit meter reasons (top two) derived from actual matched features.
7. Feedback capture: clicked, saved, watched, dismissed, not interested, rated.
8. Feature flag (SiteSetting) to turn the AI Finder off.

Acceptance:
- Unit tests with mocked LLM: invalid output -> fallback; hallucinated title -> dropped; ambiguous query -> at most one clarifying question.
- Rate limiting and per-user cost caps in place.
- Recommendations for the same request and catalog snapshot are reproducible when LLM output is held constant.

Follow the master prompt process: Implementation Plan artifact first and wait for my approval; small commits; run /verify; browser-verify at 360/768/1280px in dark and light; finish with a Walkthrough artifact. Tick completed items in docs/13-MVP-CHECKLIST.md. Do not start the next sprint.
```
