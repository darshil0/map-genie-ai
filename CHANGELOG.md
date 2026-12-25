# 📜 Changelog

All notable changes to Map-Genie are documented below. This project follows the [Keep a Changelog](https://keepachangelog.com/) format and uses semantic versioning where applicable.

## [Unreleased]

### Added
- Independent floating map location search bar (`MapPanel`) decoupled from the right-panel AI chat composer, with target-scoped voice input (`"map"` vs `"chat"`).
- Drag-and-drop stop reordering in the **Planner** tab (ID-based so reordering works accurately with category filters enabled).
- Estimated straight-line leg distances between consecutive stops and total route distance via `src/utils/route.ts`, with unit tests in `tests/test_geocoder.ts`.
- One-click Google Maps **Directions** link on every suggested and planned stop.
- Safe JSON itinerary import (2 MB size cap, shape validation, duplicate ID deduplication, and automatic geocoding for stops missing coordinates) with inline status feedback, plus `geocodingStatus` included in JSON exports.

### Changed
- Rolled out a cohesive cartographic light-mode UI across `ControlPanel`, `MobileNav`, `MapContainer`, `MapPanel`, `AssistantPanel`, `ItineraryAnalytics`, `WeatherWidget`, and `PlaceForm`.
- Converted `PlaceForm` into a centered modal dialog with backdrop click and `Escape` key dismissal.
- Made `ItineraryAnalytics` collapsible (collapsed by default) and hairline-divided, with tabular numerals.
- Simplified `WeatherWidget` into a flat single-elevation light card with a segmented `°F`/`°C` toggle and tabular numerals.
- Aligned `index.html` Google Fonts (`Syne`, `DM Sans`, `JetBrains Mono`) and title/meta tags with the design tokens in `src/index.css`, and added `prefers-reduced-motion` and `:focus-visible` rules.
- Harmonized category filter chips, replaced duplicate emojis beside icons with clean labels, and switched the Assistant/Planner switcher to a segmented control with single-elevation white cards.
- Removed legacy unused CSS classes (`.bg-mesh-glow`, `.btn-tab`, `.glass-panel`) and decorative pulsing/pinging animations from pins, weather icons, and overlays.
- Organized `src/components/` into feature folders (`assistant/`, `layout/`, `map/`), extracted shared category constants and starter prompts into `src/constants/categories.ts`, moved `localStorage` keys and shape validators into `src/utils/storage.ts`, and reused `hasValidCoordinates` from `src/utils/route.ts` across `App.tsx`, `MapContainer.tsx`, and `WeatherWidget.tsx`.
- Streamlined `.gitignore` to Node.js/TypeScript rules by removing obsolete Python entries while preserving `/data/`.

### Fixed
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
