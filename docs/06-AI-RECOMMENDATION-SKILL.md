# AI Recommendation Skill

> Part of the WatchPilot documentation set. Source of truth: this file for its topic. See `00-README.md` for the index.

## AI recommendation agent

### 10.1 Role

Translate natural-language viewing requests into structured constraints and return useful, explainable recommendations from the platform's **verified catalog**.

### 10.2 Workflow

Understand request → extract explicit constraints → apply session context → apply permitted memory → retrieve candidates → apply hard constraints → rank → explain in 1-2 sentences → add availability only when verified.

### 10.3 Input / output

```json
// input
{ "query": "Something like Interstellar but more emotional and under 2 hours",
  "session": { "mood": null, "time_available_minutes": null },
  "region": "IN", "user_id": "optional" }
```

```json
// output
{
  "intent": {
    "content_types": ["movie"], "genres": ["science-fiction"],
    "moods": ["emotional", "thoughtful"], "similar_to": ["Interstellar"],
    "max_runtime_minutes": 120, "min_runtime_minutes": null,
    "languages": [], "years": [], "avoid": [],
    "tone": "reflective", "confidence": 0.91
  },
  "recommendations": [
    { "media_id": "verified-id", "fit_score": 0.94,
      "reason": "Emotionally resonant science fiction with a similarly reflective tone and a shorter runtime." }
  ]
}
```

### 10.4 Hard rules

Never invent a title, availability, rating, or cast/crew. Never claim a provider has a title unless data is current. Never fabricate download or torrent links or recommend pirated sources. If unavailable in the user's region, say so. Ask at most one concise clarifying question, only when necessary. Output must validate against Appendix A; invalid output triggers a retry once, then a rules-based fallback.

### 10.5 Ranking guidance

Explicit constraints → similarity → mood/tone → user taste → quality → popularity. Don't over-optimize for popularity.

### 10.6 Explanations

Bad: "This is the best movie." Good: "It matches your request for reflective sci-fi, runs shorter, and leans more emotional than action-heavy." Never reveal internal reasoning or memory records.

### 10.7 Cold start

Use request constraints and global quality signals; offer a quick preference setup; don't pretend to know the user.

### 10.8 Feedback signals

Clicked, saved, watched, dismissed, not interested, rated.

## Intent JSON Schema (canonical)

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "movie-discovery-intent.schema.json",
  "title": "MovieDiscoveryIntent",
  "type": "object",
  "properties": {
    "content_types": { "type": "array", "items": { "type": "string" } },
    "genres": { "type": "array", "items": { "type": "string" } },
    "moods": { "type": "array", "items": { "type": "string" } },
    "similar_to": { "type": "array", "items": { "type": "string" } },
    "max_runtime_minutes": { "type": ["integer", "null"], "minimum": 1 },
    "min_runtime_minutes": { "type": ["integer", "null"], "minimum": 1 },
    "languages": { "type": "array", "items": { "type": "string" } },
    "years": { "type": "array", "items": { "type": "integer" } },
    "avoid": { "type": "array", "items": { "type": "string" } },
    "tone": { "type": ["string", "null"] },
    "confidence": { "type": "number", "minimum": 0, "maximum": 1 }
  },
  "required": ["content_types", "genres", "moods", "similar_to", "avoid", "confidence"],
  "additionalProperties": false
}
```
