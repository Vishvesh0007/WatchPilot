# Personalization Memory Specification

> Part of the WatchPilot documentation set. Source of truth: this file for its topic. See `00-README.md` for the index.

## Personalization memory

### 11.1 Categories

1. **Explicit preferences** (high confidence): favorite/disliked genres, languages, runtime, content type.
2. **Behavioral signals:** ratings, saves, repeated searches, accepted/rejected recs, completed watches. Not permanent facts.
3. **Conversational/session:** "tonight something light". Session-scoped unless the user asks to remember.

### 11.2 Memory object

```json
{ "key": "preferred_genres", "value": ["science-fiction", "psychological-thriller"],
  "source": "EXPLICIT", "confidence": 0.98, "created_at": "2026-10-06T00:00:00Z", "expires_at": null }
```

### 11.3 Rules

1. Never store a preference from one guessed sentence. 2. Explicit outranks inferred. 3. Recent session context outranks long-term taste. 4. Negative feedback is a signal, not an irreversible rule. 5. Every memory has confidence. 6. Behavioral memories decay. 7. Users can inspect and delete everything. 8. Never store sensitive attributes. 9. Don't store raw conversations when a structured preference suffices. 10. Don't expose hidden reasoning.

### 11.4 Precedence

Current explicit request → session constraints → explicit long-term preferences → recent behavior → older inferred behavior → global popularity.

### 11.5 Decay

`new_confidence = old_confidence × 0.5^(days_elapsed / half_life)`. Half-lives: behavioral 30 days; temporary event preference 2 days; session preference expires at session end; explicit preferences do not decay.

### 11.6 Privacy controls and safety

Settings: personalization on/off; AI memory on/off; clear recommendation history; clear saved preferences; export; delete account. Never personalize around health, religion, politics, race/ethnicity, sexual orientation, criminal history, precise location, or other highly sensitive attributes.

Agent instruction: *Use only the minimum memory necessary. Prefer current explicit constraints. Treat inferred taste as probabilistic. Never claim a user likes something without strong evidence or an explicit statement. Don't reveal memory records unless asked. When asked to forget, stop using it and route through the supported deletion controls.*
