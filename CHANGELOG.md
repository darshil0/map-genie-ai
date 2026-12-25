# 📜 Changelog

All notable changes to Map-Genie are documented below. This project follows the [Keep a Changelog](https://keepachangelog.com/) format and uses semantic versioning where applicable.

## [Unreleased]

### Added
- **Multi-day trip scheduling & time slots**: Group stops into Day 1, Day 2, etc., filter by day or add days (+ Day, up to 30), assign optional `HH:MM` time slots, and reassign stops between days inline or via drag-and-drop.
- **Route optimization & travel modes**: Nearest-neighbor + 2-opt **Optimize** button scoped per day, **Walk** / **Drive** duration estimates, and **Full route** multi-stop Google Maps links (`origin`, `destination`, `waypoints`, `travelmode`).
- **Switchable map styles & Drop pin**: Style switcher (`Light`, `Street`, `Terrain`, `Dark`) via `src/constants/mapStyles.ts`, plus **Drop pin** mode to click anywhere on the map and add a stop with exact coordinates.
- **Undo / Redo history**: 30-step history stack for stop edits, deletions, reordering, day changes, optimization, imports, preset/saved-route loads, and AI replacements (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` / `Ctrl+Y`).
- **Printable trip summary / PDF view**: `PrintPreviewModal` with day-by-day layout and `@media print` styling.
- **Trip Budget Calculator**: Persistent planner widget (`BudgetCalculator`) estimating accommodation, dining, and activity costs in `USD`, `EUR`, `GBP`, or `JPY` with per-person and per-day totals.
- **5-day weather forecast chart**: Expandable interactive forecast visualization (`ForecastChart`) inside `WeatherWidget` using Open-Meteo daily highs, lows, conditions, and precipitation probability.
- **Shareable itinerary links**: Compact UTF-8-safe Base64URL `#itinerary=` URL generation and decoding (`src/utils/share.ts`, up to 50 stops / 16,000 encoded characters) preserving `day` and `timeSlot` client-side.
- **Offline support (PWA)**: Service worker and manifest via `vite-plugin-pwa`, Workbox runtime caching (map tiles, Leaflet CDN, Google Fonts, Open-Meteo), generated PNG/SVG icons in `public/`, `OfflineNotice`, `OfflineCacheCard`, and `PWAInstallButton`.
- Independent floating map location search bar (`MapPanel`) decoupled from the right-panel AI chat composer, with target-scoped voice input (`"map"` vs `"chat"`).
- Drag-and-drop stop reordering in the **Planner** tab, estimated leg/total distances (`src/utils/route.ts`), one-click Google Maps **Directions** links per stop, and safe JSON itinerary import (2 MB limit, validation, ID deduplication, auto-geocoding) with `geocodingStatus` included in exports.

### Changed
- **Organized documentation**: Split detailed documentation into focused guides under `docs/` (`docs/README.md`, `docs/FEATURES.md`, `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/DEPLOYMENT.md`) and streamlined `README.md` as a concise entry point.
- Rolled out a cohesive cartographic light-mode UI across `ControlPanel`, `MobileNav`, `MapContainer`, `MapPanel`, `AssistantPanel`, `ItineraryAnalytics`, `WeatherWidget`, and `PlaceForm`.
- Converted `PlaceForm` into a centered modal dialog with backdrop click and `Escape` key dismissal.
- Made `ItineraryAnalytics` collapsible (collapsed by default) and hairline-divided, with tabular numerals.
- Simplified `WeatherWidget` into a flat single-elevation light card with a segmented `°F`/`°C` toggle and tabular numerals.
- Aligned `index.html` Google Fonts (`Syne`, `DM Sans`, `JetBrains Mono`) and title/meta tags with the design tokens in `src/index.css`, and added `prefers-reduced-motion` and `:focus-visible` rules.
- Harmonized category filter chips, replaced duplicate emojis beside icons with clean labels, and switched the Assistant/Planner switcher to a segmented control with single-elevation white cards.
- Removed legacy unused CSS classes (`.bg-mesh-glow`, `.btn-tab`, `.glass-panel`) and decorative pulsing/pinging animations from pins, weather icons, and overlays.
- Organized `src/components/` into feature folders (`assistant/`, `layout/`, `map/`), extracted shared category constants and starter prompts into `src/constants/categories.ts`, map styles/day colors into `src/constants/mapStyles.ts`, `localStorage` keys/safe wrappers/validators into `src/utils/storage.ts`, and reused `hasValidCoordinates` from `src/utils/route.ts`.
- Streamlined `.gitignore` to Node.js/TypeScript rules by removing obsolete Python entries while preserving `/data/`.

### Fixed
- Made undo/redo history updates React 19 `StrictMode`-pure by tracking history synchronously via refs outside state updaters (prevents duplicate history entries on double-invocation).
- Scoped Planner move up/down reordering and disable states strictly within each day group, stably sorted `filteredPlaces` by day so map pin badges, Planner cards, routes, and print summaries match 1-to-1.
- Added `computeTotalDistanceByDayKm` (with regression tests in `tests/test_geocoder.ts`) so overall trip distance totals exclude artificial inter-day jumps.
- Reset stale `activeDayFilter` (and `extraDays`) and routed loads through `commitPlaces` when importing JSON, loading US state presets, recalling saved routes, or applying AI `replace` responses.
- Enabled the **Optimize** button only when at least one visible day has 3 or more geocoded stops.
- Closed the map style dropdown on outside clicks or `Escape`, cancelled drop-pin mode on `Escape`, and moved switched tile layers behind overlays/polylines with `.bringToBack()`.
- Replaced direct `localStorage` calls with exception-safe wrappers (`safeGetStorageItem`, `safeSetStorageItem`, `safeRemoveStorageItem`) and replaced remaining `any` types in `App.tsx` with strict TypeScript interfaces and `unknown` narrowing.
- Fixed Tailwind CSS v4 spacing bug by moving base CSS resets inside `@layer base` in `src/index.css` so utility padding and margin classes apply properly.
- Added bottom padding on mobile (`pb-16 lg:pb-0`) and adjusted floating map search bar offsets (`right-14 sm:inset-x-4`) so mobile controls clear both the fixed bottom navigation bar and Leaflet zoom buttons.

---

## [1.9.0] - 2026-12-24

### Added
- Server-side `GET /api/geocode` proxy with a shared 1 req/s Nominatim queue, bounded in-memory cache, 8s timeout, and configurable `NOMINATIM_CONTACT` `User-Agent`.
- Explicit `"Locating..."` status, `"Location could not be found"` notice, and per-spot **Retry** action for failed geocodes.
- Server-validated `mode` (`"append"` | `"replace"`) field in the Gemini response schema to replace client-side keyword refinement detection.
- `engines` field requiring Node.js `>=22.0.0` and `@types/react` / `@types/react-dom` dev dependencies with TypeScript `strict` mode enabled.

### Fixed
- Kept new spots at `null` coordinates with `geocodingStatus: "loading"` until geocoding succeeds, removed all random coordinate jitter, and treated `0` as a valid coordinate across map, bounds, route, analytics, and weather paths.
- Fixed reordering to swap by place ID so Up/Down controls work accurately with category filters enabled.
- Bound Leaflet marker event handlers to the latest place object via `placesByIdRef` instead of creation-time closures.
- Guarded all `localStorage` `JSON.parse` calls with shape validators, removed `map_genie_location` when cleared, avoided nested React state setters, and protected async geocode updates against overwriting in-flight user edits.
- Re-geocoded edited spots only when their address changes or existing coordinates are missing.
- Updated `WeatherWidget` to request `wind_speed_unit=mph`, abort stale requests safely, and compute Fahrenheit from unrounded Celsius values.
- Replaced raw bold markers with safe React `<strong>` rendering, fixed user chat bubble text contrast, updated welcome text to match light map tiles, aligned the Export JSON button disabled state with total saved places, removed the unused `navigator.geolocation` request, and memoized `filteredPlaces`.
- Replaced stub/live backend tests with mocked integration tests against the real Express `app` and guaranteed non-zero exit codes on failure.

### Security
- Built Leaflet marker and popup content using safe DOM nodes (`textContent`) instead of HTML string interpolation.
- Hardened `/api/chat` with strict payload validation, per-IP rate limiting (10 req/min), 30s timeout, response schema validation, and generic error responses.
- Split build output into `dist/client` and `dist/server.cjs` so production only serves client assets.
- Upgraded `Dockerfile` and CI to Node.js 22, switched to `npm ci --omit=dev`, ran the container as the non-root `node` user, and made CI fail on high/critical production vulnerabilities.
- Switched Gemini model selection to `process.env.GEMINI_MODEL` defaulting to `gemini-3.8-flash`.
- Ran `npm audit fix` (without `--force`) to resolve upgradeable advisories.

### Removed
- Removed the unused `backend_python/` FastAPI backend and its CI/config references (Node/Express is the sole backend).

---

## [1.8.2] - 2026-09-14

### Added
- Production `Dockerfile` for containerized deployments.
- CI/CD step for the Python unit test suite with `pytest`.

### Fixed
- Updated the GitHub Actions workflow to validate `dist/server.cjs` and handle API secrets more safely.
- Replaced deprecated `datetime.utcnow()` usage with `datetime.now(timezone.utc)` in the Python backend.

### Changed
- Cleaned up the project structure by moving `legacy-prototype.html` to `docs/archive/legacy-prototype.html`.
- Removed the empty `.aistudio` assets folder.

---

## [1.8.1] - 2026-06-17

### Fixed
- Fixed TrustedHostMiddleware allowed-host configuration in the Python backend for test and HTTP origin scenarios.
- Relaxed overly strict dependency pins in `backend_python/requirements.txt`.
- Removed the redundant duplicate `backend_python/mapgenie_fastapi.py` file.

---

## [1.8.0] - 2026-06-16

### Added
- Introduced the FastAPI-based Python backend in `backend_python/`.
- Added the weather widget for live Open-Meteo forecasts.
- Added itinerary analytics for trip insights and category distribution.

### Documentation
- Updated `README.md` with the Python backend setup and frontend feature list.
- Expanded `CHANGELOG.md` for the 1.8.0 release.

---

## [1.7.0] - 2026-06-15

### Features
- Refactored large JSX blocks into modular components:
  - `ControlPanel.tsx`
  - `MapPanel.tsx`
  - `AssistantPanel.tsx`
  - `PlaceForm.tsx`
  - `MobileNav.tsx`
- Reorganized the codebase by moving backend logic to `src/server/` and tests to `tests/`.

### Documentation
- Updated `README.md` with clearer installation instructions and project structure.
- Refreshed `CHANGELOG.md` for the refactor.

### Refactoring
- Improved maintainability by decoupling UI logic into dedicated components.
- Updated `package.json` scripts to match the new structure.

---

## [1.6.0] - 2026-04-15

### Added
- Introduced the high-contrast paper accent theme and CSS custom property system.
- Overhauled the typography system for readability.

### Fixed
- Fixed JSX compilation issues in `SearchBar.tsx` and `MapContainer.tsx`.
- Restored clean production builds.

---

## [1.5.0] - 2026-03-10

### Added
- Added the adaptive mobile sidebar.
- Added the glassmorphic overlay form for custom itinerary editing.

---

## [1.1.0] - 2026-01-15

### Added
- Initial release with Gemini chat support and speech input.
- Added Leaflet map integration with Nominatim geocoding.
