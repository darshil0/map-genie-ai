# Deployment, Testing & Security

---

## Environment Variables

Copy `.env.example` to `.env` and fill in your values. Never commit `.env` to version control.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes (for `/api/chat`) | — | Server-side Google Gemini API key; never exposed to the browser |
| `GEMINI_MODEL` | No | `gemini-3.8-flash` | Gemini model ID used by `/api/chat` |
| `PORT` | No | `3000` | HTTP port bound by Express |
| `NODE_ENV` | No | `development` | Set to `production` when running built bundles directly |
| `NOMINATIM_CONTACT` | No | Project URL | Contact email or URL sent in the Nominatim `User-Agent` header |

---

## Build & Run Locally

```bash
npm ci
npm run lint     # Strict TypeScript check (tsc --noEmit)
npm test         # Unit + mocked Express integration tests
npm run build    # Builds client to dist/client and server to dist/server.cjs
npm run start    # Starts production server serving only dist/client
```

---

## Docker

Build the production bundles first, then build and run the Node 22 Alpine container (installs production dependencies only with `npm ci --omit=dev` and runs as the non-root `node` user):

```bash
npm run build
docker build -t map-genie:local .
docker run --rm -p 3000:3000 --env-file .env map-genie:local
```

---

## Test Suites

Run both suites with:

```bash
npm test
```

- **`tests/test_geocoder.ts`** — Covers `/api/geocode` client parsing, error handling, `(0, 0)` coordinates, Haversine leg distances, multi-day totals excluding inter-day jumps (`computeTotalDistanceByDayKm`), walking/driving durations, nearest-neighbor + 2-opt optimization (overall and per-day), single/multi-stop Google Maps URLs, and `#itinerary=` share-link encode/decode validation.
- **`tests/test_backend.ts`** — Mounts the real Express `app` on an ephemeral port with Gemini and Nominatim mocked (no live external calls). Covers `/api/health`, `404` unknown API routes, `400` malformed JSON and invalid payloads, `502` schema failures, `429` rate limiting, queue spacing (`>= 1s`), caching, and `NOMINATIM_CONTACT` `User-Agent` headers.
- Both suites exit non-zero on failure.

---

## CI/CD Pipeline

`.github/workflows/ci-cd.yml` runs on Node.js 22:

1. **Validate & Build** — `npm ci`, `npm run lint`, non-blocking moderate audit, `npm run build`, verifies `dist/client/index.html` and `dist/server.cjs`, uploads `dist/` artifact.
2. **Test** — Runs `npm test` with `NODE_ENV=test`.
3. **Security Scan** — Fails on high or critical production dependency vulnerabilities (`npm audit --omit=dev --audit-level=high`).
4. **Build Container** — On pushes to `main` or `dev`, builds and smoke-tests the Docker image from the validated `dist/` artifact.
5. **Summary** — Writes a job status table to `$GITHUB_STEP_SUMMARY` and fails if any required stage fails.

---

## Security Notes

- `GEMINI_API_KEY` stays strictly server-side; the server never logs API keys or full prompt text.
- Leaflet marker icons and popups are built with DOM nodes and `textContent` rather than HTML string interpolation.
- Chat bold formatting renders React `<strong>` elements with no raw HTML injection.
- Shareable `#itinerary=` links store data solely in the client-side URL fragment so trip details are not sent to server logs.
- Production builds output `dist/client` and `dist/server.cjs` separately; Express serves only `dist/client` and blocks source, bundle, and `.env` paths.
- Local storage reads/writes are wrapped in exception-safe helpers with JSON shape validation and normalization.
