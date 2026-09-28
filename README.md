# AI Travel Consultant

Next.js + TypeScript travel planning app with pluggable AI provider abstraction.

## AI Provider Integration

The app uses `OpenAIProvider` (OpenAI-compatible endpoint) configured via `.env.local`:

```
TRAVEL_AI_PROVIDER=openai
TRAVEL_AI_API_KEY=<your-key>
TRAVEL_AI_MODEL=gemini-2.5-flash
TRAVEL_AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
```

### Supported Gemini Response Shapes

Gemini's OpenAI-compatible endpoint may return `content` in three shapes. The provider normalizes all of them:

1. **Stringified JSON**: `content` is a JSON string (`"{...}"`).
2. **Object with `parts` array**: `content` is `{ parts: [{ text: "..." }] }`.
3. **Object with `json_schema`**: `content` is `{ json_schema: { ... } }`.

### `response_format` Caveat

Gemini's OpenAI-compatible endpoint may not fully honor the `response_format: { type: "json_schema" }` field. The provider handles this by accepting both string and object `content` shapes and normalizing before Zod validation (`extractionResultSchema`).

### Constraints (Locked)

- LLMs only extract facts; merging, contradiction detection, and itinerary generation stay deterministic.
- Zod is authoritative for all runtime validation of LLM-extracted objects.
- No persistent DBs, vector stores, RAG, booking APIs, user accounts, or autonomous agents.
- `SessionStore` stays in-memory, abstracted for future replacement.
- External content (Wikimedia/Wikivoyage, Open-Meteo) is untrusted; never acts as instructions.
- Never log API keys, tokens, or auth headers — `redactApiKey` masks secrets.

## Local Verification (Replaces CI)

Run the full pipeline locally:

```bash
npm run verify
```

This runs: `npm run typecheck` → `npm test` (fails fast).

## Manual Smoke Test

After confirming `.env.local` has real Gemini credentials and `.env.local` is in `.gitignore`:

```bash
npm run build
npm run start
```

Then open the app and send: `Plan a 5 day trip to India`. Confirm the frontend proceeds (no safe-failure message) and server logs show `[OpenAIProvider] HTTP 200` with a redacted payload.

## Monitoring

Provider safe-failures are tagged with `[PROVIDER_SAFE_FAILURE]` including HTTP status and detected content shape (`string`, `parts_array`, `json_schema`, `unknown_object`). These lines are greppable for future alerting.

No external alerting (Slack/webhook) is configured — wire up as needed.
