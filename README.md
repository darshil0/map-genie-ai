# Map-Genie

Your AI-powered travel sidekick for finding, planning, and saving place recommendations on a live light-mode map.

Map-Genie turns a natural-language prompt like "cozy coffee shops in Amsterdam" or "hidden temples near Kyoto" into a dynamic itinerary: it generates place suggestions, geocodes them through a queued server proxy, displays live local weather and analytics, and lets you refine your search without losing context.

---

## Features

- Independent map location search bar (geocodes and pans directly) and right-panel AI chat input, each with target-scoped voice input
- Gemini-powered itinerary and recommendation generation with server-validated `mode` (`"append"` or `"replace"`) for follow-up refinements
- Interactive Leaflet map (CartoDB Positron light tiles) with category-based filtering, dashed route polylines, optional coordinate grid, and safe DOM-built markers/popups
- Centered modal add/edit dialog (`Escape` and backdrop dismiss) with queued Nominatim geocoding, `"Locating..."` status indicators, visible errors, and per-spot **Retry**
- Sequential **Planner** tab with drag-and-drop and Up/Down reordering by place ID (works accurately with category filters active)
- Estimated straight-line distances between stops and across the route, plus one-click Google Maps **Directions** links per stop
- Flat light-mode live weather widget powered by Open-Meteo (segmented `°F`/`°C` toggle, wind in mph, stale-request cancellation)
- Collapsible light-mode itinerary summary showing total stops, top category, estimated distance, category breakdown, and resolved geocode rate
- Built-in US state itinerary presets, saved routes in `localStorage`, and safe JSON itinerary import/export (2 MB limit, shape validation, auto-geocoding for missing coordinates)
- Crisp cartographic light theme (`Syne`, `DM Sans`, and `JetBrains Mono`) with accessible focus states, `prefers-reduced-motion` support, mobile bottom navigation clearance, and safe bold formatting in chat

---

## Tech stack

- Frontend: React 19 + TypeScript (`strict`) + Vite 6
- Styling: Tailwind CSS v4
- Maps: Leaflet
- Backend: Express.js + Node.js 22+
- AI: Google Gemini (`gemini-3.8-flash` default via `GEMINI_MODEL`, server-side only)
- Geocoding: OpenStreetMap Nominatim (via queued, cached `GET /api/geocode` proxy)
- Weather: Open-Meteo API

---

## Repository

- GitHub: https://github.com/darshil0/map-genie-ai

---

## Getting started

### Prerequisites

- Node.js 22 or newer (`engines.node: ">=22.0.0"`)
- A Google Gemini API key from https://ai.google.dev/

### Installation

1. Clone the repo:

   ```bash
   git clone https://github.com/darshil0/map-genie-ai.git
   cd map-genie-ai
   ```

2. Install dependencies:

   ```bash
   npm ci
   ```

3. Copy `.env.example` to `.env` and fill in your values:

   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.8-flash
   PORT=3000
   NODE_ENV=development
   NOMINATIM_CONTACT=you@example.com
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open the app in a browser at:

   ```text
   http://localhost:3000
   ```

### Environment variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes (for `/api/chat`) | — | Server-side Google Gemini API key; never exposed to the browser |
| `GEMINI_MODEL` | No | `gemini-3.8-flash` | Gemini model ID used by `/api/chat` |
| `PORT` | No | `3000` | HTTP port bound by Express |
| `NODE_ENV` | No | `development` | Set to `production` when running built bundles directly |
| `NOMINATIM_CONTACT` | No | Project URL | Contact email or URL sent in the server-side Nominatim `User-Agent` header |

---

## Scripts

```bash
npm run dev     # Start the Express + Vite middleware development server
npm run build   # Build client to dist/client and production server to dist/server.cjs
npm run start   # Run the production server (dist/server.cjs; serves only dist/client)
npm run clean   # Remove the dist/ directory
npm run test    # Run geocoder unit tests and mocked Express integration tests
npm run lint    # Type-check the project with TypeScript (strict mode)
```

---

## API

The Express server exposes the following JSON endpoints. Unknown `/api/*` routes return JSON `404`, and malformed JSON request bodies return JSON `400`.

### Health check

```http
GET /api/health
```

Returns `200`:

```json
{
  "status": "healthy",
  "timestamp": "2026-12-24T00:00:00.000Z"
}
```

### Geocode lookup

```http
GET /api/geocode?q=Amsterdam+Central+Station
```

Proxies geocoding requests to OpenStreetMap Nominatim through one shared FIFO queue rate-limited to **1 request/second**, with a bounded in-memory cache (1h hit TTL, 2m miss TTL, max 500 entries), an 8s upstream timeout, and a `User-Agent` header built from `NOMINATIM_CONTACT`.

- Query param `q`: required, trimmed length 1–300 characters
- `200`: `{ "latitude": number, "longitude": number }` (treats `0` as a valid coordinate)
- `400`: missing or out-of-range `q`
- `404`: location not found
- `502`: upstream Nominatim error or invalid response
- `504`: upstream timeout

### Chat recommendations

```http
POST /api/chat
Content-Type: application/json
```

Body:

```json
{
  "message": "Cozy coffee shops in Amsterdam",
  "history": [
    { "sender": "user", "text": "Hidden temples near Kyoto" }
  ],
  "currentLocation": {
    "name": "Kyoto, Japan",
    "latitude": 35.0116,
    "longitude": 135.7681
  }
}
```

Validation and protection:
- JSON body limit: `64kb`
- `message`: required string, 1–2000 characters after trimming
- `history`: optional array of `{ sender: "user" | "assistant", text: string }`; server keeps the last 20 entries and caps each `text` at 2000 characters
- `currentLocation`: optional object with finite `latitude` (`[-90, 90]`) and `longitude` (`[-180, 180]`)
- Rate limit: `10 requests/minute` per IP (`429` with `Retry-After` header)
- Upstream Gemini timeout: `30s` (`504`)
- Strict response schema validation (`502` on invalid model output) and generic error responses

Response (`200`):

```json
{
  "mode": "replace",
  "resolvedLocation": {
    "name": "Amsterdam, Netherlands",
    "latitude": 52.3676,
    "longitude": 4.9041
  },
  "aiResponseText": "Here are some cozy coffee shops in Amsterdam.",
  "spots": [
    {
      "name": "Cafe Winkel 43",
      "description": "Classic neighborhood spot known for its apple pie and coffee.",
      "whyMatch": "Warm, lively atmosphere in the Jordaan.",
      "emoji": "☕",
      "address": "Noordermarkt 43, Amsterdam, Netherlands",
      "category": "cafe"
    }
  ]
}
```

---

## Project structure

```text
.
├── .github/
│   └── workflows/
│       └── ci-cd.yml
├── docs/
│   └── archive/
│       └── legacy-prototype.html
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css
│   ├── types.ts
│   ├── components/
│   │   ├── assistant/
│   │   │   ├── AssistantPanel.tsx
│   │   │   ├── ItineraryAnalytics.tsx
│   │   │   └── PlaceForm.tsx
│   │   ├── layout/
│   │   │   ├── ControlPanel.tsx
│   │   │   └── MobileNav.tsx
│   │   └── map/
│   │       ├── MapContainer.tsx
│   │       ├── MapPanel.tsx
│   │       └── WeatherWidget.tsx
│   ├── constants/
│   │   └── categories.ts
│   ├── data/
│   │   └── usStatesData.ts
│   ├── server/
│   │   └── server.ts
│   └── utils/
│       ├── geocoder.ts
│       ├── route.ts
│       └── storage.ts
├── tests/
│   ├── test_backend.ts
│   └── test_geocoder.ts
├── .env.example
├── CHANGELOG.md
├── Dockerfile
├── LICENSE
├── README.md
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Docker

Build the bundles first, then build and run the Node 22 Alpine image (runs as the non-root `node` user and installs only production dependencies via `npm ci --omit=dev`):

```bash
npm run build
docker build -t map-genie:local .
docker run --rm -p 3000:3000 --env-file .env map-genie:local
```

---

## Testing & CI

Run the checks locally:

```bash
npm run lint
npm run build
npm test
npm audit --omit=dev --audit-level=high
```

- `tests/test_geocoder.ts` verifies `/api/geocode` client parsing, error handling, `(0, 0)` coordinates, Haversine route distance calculations, and Google Maps Directions URL generation.
- `tests/test_backend.ts` mounts the real Express `app` on an ephemeral port with Gemini and Nominatim mocked (no live external API calls). It covers `/api/health`, `404` unknown API routes, `400` malformed JSON and invalid payloads, `502` schema failures, `429` rate limiting, queue spacing (`>= 1s`), caching, and `NOMINATIM_CONTACT` `User-Agent` headers.
- Both suites exit non-zero on any failure.
- GitHub Actions runs on Node 22 and fails on high or critical production dependency vulnerabilities.

---

## Usage examples

### Jump to a location on the map

Use the floating search bar at the bottom of the map (or its microphone button) to geocode and pan to any city or address without starting a chat prompt.

### Search for places

Type or speak a prompt in the **Assistant** panel composer, such as:

> "Best ramen spots in Shinjuku with a traditional vibe"

### Plan, reorder, and export your route

Open the **Planner** tab to:
- Add or edit spots in the centered modal dialog; editing an address clears old coordinates and re-geocodes automatically (click **Retry** if a lookup fails).
- Drag stops by their grip handle—or use the arrow buttons—to reorder your route and update leg distances.
- Click **Directions** on any stop to open it in Google Maps.
- **Import** a previously exported JSON itinerary (or **Export** your current stops, including `geocodingStatus`).

### Refine the search

Follow up with prompts such as:

> "Parks nearby"
> "More historical options"
> "Places to sit and relax"

The model returns `mode: "append"` to add highlights to the current destination without replacing existing stops, or `mode: "replace"` when starting a fresh search.

---

## Security notes

- `GEMINI_API_KEY` stays strictly server-side; the server never logs API keys or full user prompt text.
- Leaflet marker icons and popups are constructed with DOM nodes and `textContent` rather than HTML string interpolation.
- Chat bold formatting renders React `<strong>` elements without raw HTML injection.
- Production builds output `dist/client` and `dist/server.cjs` separately; the server serves only `dist/client` and blocks source/bundle/env paths.

---

## Contributing

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Run `npm run lint`, `npm run build`, and `npm test`.
5. Open a pull request.

---

## License

This project is licensed under the MIT License. See `LICENSE` for details.
