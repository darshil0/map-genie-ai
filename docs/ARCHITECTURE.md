# Architecture Overview

Map-Genie is a TypeScript full-stack web application built with a React 19 + Vite 6 single-page client and an Express 4 server.

---

## High-Level Flow

```text
Browser (React 19 + Leaflet + Workbox SW)
  ├── /api/chat      ──► Express ──► Google Gemini API (server-side key only)
  ├── /api/geocode   ──► Express ──► Shared FIFO queue (1 req/s) + LRU-like cache ──► Nominatim
  ├── /api/health    ──► Express health probe
  ├── Map tiles      ──► CartoDB / OpenStreetMap / OpenTopoMap (CacheFirst in SW)
  └── Weather data   ──► Open-Meteo API (NetworkFirst in SW)
```

---

## Tech Stack

- **Frontend**: React 19, TypeScript (`strict: true`), Vite 6, Tailwind CSS v4
- **Maps**: Leaflet 1.9.4 with custom DOM-built marker icons and popups
- **Icons & Motion**: `lucide-react`, `motion`
- **PWA / Offline**: `vite-plugin-pwa` + Workbox runtime caching
- **Backend**: Express 4 on Node.js `>=22.0.0` (dev via `tsx`, production bundled with `esbuild` to `dist/server.cjs`)
- **AI**: `@google/genai` (`gemini-3.8-flash` default via `GEMINI_MODEL`)
- **Geocoding**: OpenStreetMap Nominatim (proxied server-side)
- **Weather**: Open-Meteo Forecast API

---

## Project Layout

```text
.
├── .github/workflows/ci-cd.yml        # Node 22 lint, build, test, audit, Docker CI
├── docs/
│   ├── README.md                      # Documentation index
│   ├── FEATURES.md                    # User feature guide
│   ├── ARCHITECTURE.md                # This file
│   ├── API.md                         # Express HTTP API reference
│   ├── DEPLOYMENT.md                  # Env vars, build, Docker, CI, security
│   └── archive/legacy-prototype.html  # Archived single-file prototype
├── public/                            # PWA icons (SVG + 192/512/maskable/apple PNGs)
├── src/
│   ├── App.tsx                        # Top-level state, undo/redo, routing, persistence
│   ├── main.tsx                       # React root mount + StrictMode + SW registration
│   ├── index.css                      # Tailwind v4 theme tokens & @media print rules
│   ├── types.ts                       # Shared domain types
│   ├── vite-env.d.ts                  # Vite & virtual:pwa-register type declarations
│   ├── components/
│   │   ├── assistant/
│   │   │   ├── AssistantPanel.tsx     # AI chat & multi-day Planner workspace
│   │   │   ├── BudgetCalculator.tsx   # Persistent trip budget estimator
│   │   │   ├── ItineraryAnalytics.tsx # Collapsible stop/distance/geocode summary
│   │   │   ├── PlaceForm.tsx          # Centered add/edit modal with day & time slot
│   │   │   └── PrintPreviewModal.tsx  # Printable / Save-as-PDF itinerary view
│   │   ├── layout/
│   │   │   ├── ControlPanel.tsx       # Layer toggles, category filters, presets, saved routes
│   │   │   ├── MobileNav.tsx          # Fixed mobile bottom tab navigation
│   │   │   ├── OfflineCacheCard.tsx   # Cached map tile stats & clear action
│   │   │   ├── OfflineNotice.tsx      # Offline/ready status banner
│   │   │   └── PWAInstallButton.tsx   # Deferred beforeinstallprompt installer
│   │   └── map/
│   │       ├── ForecastChart.tsx      # Interactive 5-day weather forecast chart
│   │       ├── MapContainer.tsx       # Leaflet map, tile switcher, drop-pin, markers, routes
│   │       ├── MapPanel.tsx           # Map wrapper + independent search bar + voice trigger
│   │       └── WeatherWidget.tsx      # Current weather card + expandable 5-day forecast
│   ├── constants/
│   │   ├── categories.ts              # Category IDs, chips, labels, emojis, starter prompts
│   │   └── mapStyles.ts               # Map tile specs (light/street/terrain/dark) & day colors
│   ├── data/
│   │   └── usStatesData.ts            # Built-in US state itinerary presets
│   ├── hooks/
│   │   ├── useOnlineStatus.ts         # Connectivity, SW readiness, & tile cache management
│   │   └── usePWAInstall.ts           # Install prompt lifecycle hook
│   ├── server/
│   │   └── server.ts                  # Express app, /api/chat, /api/geocode, static serving
│   └── utils/
│       ├── geocoder.ts                # Client wrapper around GET /api/geocode
│       ├── route.ts                   # Haversine math, multi-day totals, 2-opt optimizer, Maps URLs
│       ├── share.ts                   # Compact Base64URL #itinerary= encode/decode & clipboard
│       └── storage.ts                 # STORAGE_KEYS, safe storage wrappers, shape validators
├── tests/
│   ├── test_backend.ts                # Mocked Express integration tests
│   └── test_geocoder.ts               # Geocoder, routing, multi-day, & share-link unit tests
├── CHANGELOG.md
├── Dockerfile
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Key Frontend Design Decisions

### StrictMode-Pure Undo/Redo
`src/App.tsx` keeps `placesRef`, `historyPastRef`, and `historyFutureRef` synchronized with React state. `commitPlaces`, `handleUndo`, and `handleRedo` compute the next snapshots synchronously outside state updater functions so React 19 `<StrictMode>` double-invocations never duplicate history entries and rapid keyboard shortcuts remain consistent.

### Consistent Day Ordering & Reordering
- `filteredPlaces` is stably sorted by `getPlaceDay(a) - getPlaceDay(b)` so Leaflet marker badges, Planner cards, multi-stop Google Maps links, and Print Preview always share the same sequence.
- `handleMovePlace` swaps stops strictly within the target stop's day group (`getPlaceDay(p) === targetDay`), preventing accidental cross-day swaps when viewing **All** days.
- `handleImportItinerary`, `handleLoadStatePreset`, `handleLoadSavedRoute`, and AI `replace` responses all run through `commitPlaces` and reset `activeDayFilter` (and `extraDays`) so newly loaded trips are immediately visible and undoable.

### Routing & Multi-Day Distance Math (`src/utils/route.ts`)
- `hasValidCoordinates(lat, lng)` validates finite bounds and treats `0` as a valid coordinate everywhere (map pins, bounds fitting, analytics, weather, sharing).
- `computeLegDistancesKm` computes consecutive leg distances within a single ordered list; `computeTotalDistanceKm` sums a single day's legs.
- `computeTotalDistanceByDayKm` groups stops by day before summing so artificial inter-day jumps are excluded from the overall trip distance.
- `optimizeRouteOrder` uses nearest-neighbor seeding plus 2-opt local improvement; `optimizePlacesByDay` scopes optimization to either the active day or each day independently while keeping unresolved stops at the end of their day.

### Safe `localStorage` Persistence (`src/utils/storage.ts`)
All persistence goes through `safeGetStorageItem`, `safeSetStorageItem`, and `safeRemoveStorageItem` (catching quota and privacy-mode errors) paired with `safeJsonParse` and runtime normalizers/validators.

| Key | Purpose |
| --- | --- |
| `map_genie_messages` | Chat conversation history |
| `map_genie_places` | Current itinerary stops |
| `map_genie_location` | Active map center (removed when cleared) |
| `map_genie_custom_saved_routes` | User-saved named routes |
| `map_genie_budget` | Trip budget calculator inputs |
| `map_genie_map_style` | Selected map style (`light` \| `street` \| `terrain` \| `dark`) |
| `map_genie_travel_mode` | Selected travel mode (`walking` \| `driving`) |

### Shareable Link Format (`src/utils/share.ts`)
`encodeItineraryToHash` serializes up to `50` places and optional `centerLocation` into a compact JSON payload using short field names (`i`, `n`, `a`, `c`, `e`, `d`, `w`, `la`, `lo`, `dy`, `t`), encoded as UTF-8-safe Base64URL under `#itinerary=`. Payloads exceeding `16000` encoded characters return `tooLong: true` and prompt the user to export JSON instead.

### PWA & Runtime Caching (`vite.config.ts`)
- Precaches built assets (`js`, `css`, `html`, `ico`, `png`, `svg`, `woff`, `woff2`) with `navigateFallback: "/index.html"` (excluding `/api/*`).
- `map-tiles-cache` (`CacheFirst`): CartoDB, OpenStreetMap, and OpenTopoMap tiles (max 500 entries, 30 days).
- `leaflet-cdn-cache` (`CacheFirst`): Leaflet CDN assets (max 10 entries, 1 year).
- `google-fonts-cache` / `gstatic-fonts-cache` (`CacheFirst`): Web fonts (max 20 entries each, 1 year).
- `weather-api-cache` (`NetworkFirst`, 4s timeout): Open-Meteo forecast responses (max 20 entries, 24 hours).
