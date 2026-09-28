# Wayfarer Travel Planner

Wayfarer is a Next.js, TypeScript, and Tailwind trip-planning studio. It collects a destination, travel vibes, dietary needs, occasion, pace, and dates, then uses Gemini to return validated state/province recommendations with nested cities and places to visit. Google Places enriches state, city, and place cards with photos, ratings, addresses, and map pins when configured.

## Configuration

Keep Gemini credentials on the server in `.env.local`:

```dotenv
TRAVEL_AI_PROVIDER=openai
TRAVEL_AI_API_KEY=<Gemini API key>
TRAVEL_AI_MODEL=<available Gemini model>
TRAVEL_AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
```

For Maps and Places, set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` to a browser key restricted by HTTP referrer and limited to the Maps JavaScript API and Places API (New). This key is necessarily visible to browsers; never use an unrestricted key. Without it, Gemini planning still works and city cards use their photo fallback, while the map displays setup guidance.

The Gemini key stays server-side and must not be exposed in browser code. Do not reuse the public Maps key as a server credential.

## Run Locally

```bash
npm install
npm run dev
```

Open the local URL printed by Next.js, choose a destination and trip preferences, select dates, then generate recommendations. The trip-notes composer also accepts free text such as “I want to visit Rajasthan for 5 days in December”; `/api/trip-chat` extracts only new facts, merges them into the current `tripContext`, and advances to the missing step. Completed chat turns and wizard submissions share the same `STATE_CAROUSEL` widget response. `npm run verify` runs TypeScript validation and tests; `npm run lint` runs ESLint.

## Recommendation Contract

The server validates wizard input and Gemini's structured output with Zod. Date ranges are calculated locally as inclusive travel days and nights. Results include trip details and all model-returned recommended states, nested cities, match reasons, and places to visit. The schema applies no fixed count cap to states, cities, or places. Google Places enriches recommendations; it does not replace generated trip content.
