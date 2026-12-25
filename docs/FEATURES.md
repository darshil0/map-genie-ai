# Features Guide

Map-Genie pairs natural-language travel discovery with a multi-day itinerary planner, live map controls, weather forecasts, trip budgeting, and offline support.

---

## AI Assistant & Voice Input

- Ask for recommendations in plain language (for example, *"Best ramen spots in Shinjuku with a traditional vibe"*).
- Follow up contextually (for example, *"Parks nearby"* or *"More historic sites"*). The server returns a validated `mode`:
  - `append` — adds new spots to your current list.
  - `replace` — starts a fresh itinerary (resetting active day filters and undoable via **Undo**).
- Both the **Assistant** composer and the floating **map search bar** have independent microphone buttons powered by the Web Speech API (when supported by the browser).
- Markdown-style bold text in assistant messages renders safely as React `<strong>` elements without raw HTML injection.

---

## Interactive Map

- **Switchable map styles**: Open the style menu in the top-left map overlay to switch between:
  - **Light** (CartoDB Positron, default)
  - **Street** (OpenStreetMap)
  - **Terrain** (OpenTopoMap)
  - **Dark** (CartoDB Dark Matter; hides the coordinate grid overlay automatically)
  - Clicking outside the menu or pressing `Escape` closes it.
- **Drop pin anywhere**: Click **Drop pin**, then click any point on the map to open the **Add Spot** modal prefilled with exact coordinates. Press `Escape` or click **Cancel pin** to exit pin mode.
- **Independent location search**: Use the floating bottom search bar to geocode and pan directly without triggering an AI chat message.
- **Color-coded day pins & route lines**: Stops and dashed route polylines are color-coded per trip day (Day 1 indigo, Day 2 teal, Day 3 rose, Day 4 amber, Day 5 violet, Day 6 sky, Day 7 emerald, Day 8+ slate). Map pin badges stay synced 1-to-1 with Planner card numbering.
- **Layer & category controls**: Toggle route polylines and the subtle cartographic grid overlay, and filter stops by category from the left **Control Panel**.

---

## Multi-Day Planner & Time Slots

- **Day grouping & filters**: Filter the map and planner to **All** days or a single **Day N**, and click **+ Day** to add a new trip day (supports up to 30 days).
- **Time slots**: Assign optional `HH:MM` time slots to any stop in the **Add/Edit Spot** modal.
- **Day reassignment**: Move any stop between days using the inline day selector (`D1`, `D2`, …) or by dragging it onto a stop in another day.
- **Reordering**: Drag stops by the grip handle or click the **Up/Down** buttons (scoped strictly within each day group).
- **Add/Edit modal**: Centered modal dialog dismissed via backdrop click or `Escape`. Editing a stop's address clears stale coordinates and re-geocodes automatically; failed lookups display a visible error banner and per-spot **Retry** button.
- **Undo & Redo**: Up to 30 history steps track adding, editing, deleting, reordering, day changes, optimization, imports, preset loads, saved-route loads, and AI replacements.
  - Shortcuts: `Ctrl/Cmd+Z` to undo, `Ctrl/Cmd+Shift+Z` (or `Ctrl+Y` on non-macOS) to redo.

---

## Routing, Distances & Google Maps

- **Walk / Drive travel mode**: Switch between walking and driving estimates in the Planner header. Preference persists in `localStorage`.
- **Shortest-order optimization**: Click **Optimize** to reorder stops within the active day (or within each day when viewing **All**) using nearest-neighbor seeding followed by 2-opt refinement. Enabled when at least one visible day has 3 or more geocoded stops.
- **Accurate multi-day totals**: Trip totals sum intra-day legs only so overnight transitions between days never add artificial straight-line jumps.
- **Google Maps integration**:
  - **Directions** link on every stop opens single-destination turn-by-turn directions.
  - **Full route** opens a multi-stop Google Maps route (`origin`, `destination`, `waypoints`, and `travelmode`) matching your current filter and travel mode.

---

## Live Weather & 5-Day Forecast

- Powered by the Open-Meteo API for the active map center (or first geocoded stop).
- Flat single-elevation card with a `°F`/`°C` toggle, wind speed in mph, feels-like temperature, humidity, and a manual refresh button.
- Expandable **5-day forecast** with an interactive chart (`ForecastChart`) displaying daily highs, lows, conditions, and precipitation probability.
- Stale in-flight requests are aborted automatically when switching destinations.

---

## Trip Budget Calculator

- Collapsible widget at the top of the **Planner** tab tracking:
  - Trip duration (days / nights) and traveler count
  - Currency (`USD`, `EUR`, `GBP`, `JPY`)
  - Accommodation cost per night
  - Dining cost per person per day
  - Activities cost per person (with category-based quick estimate presets)
- Persists automatically in `localStorage` and displays total, per-person, and per-day estimates.

---

## Itinerary Analytics

- Collapsible summary header showing total stops, top category, total intra-day distance, category breakdown, and geocoding success rate.

---

## Sharing, Exporting, Printing & Presets

- **Shareable web link**: Click **Share** in the Planner toolbar to generate a compact UTF-8-safe Base64URL `#itinerary=` link (up to 50 stops, max 16,000 encoded characters) including names, addresses, coordinates, categories, emojis, descriptions, notes, days, and time slots. Because data stays in the URL fragment, it is never sent to server logs. Opening a shared link automatically loads it, clears the fragment, and geocodes any stops missing coordinates.
- **JSON Import & Export**: Export your full itinerary (including `geocodingStatus`, `day`, and `timeSlot`) to a `.json` file, or import a file up to 2 MB with shape validation, duplicate ID deduplication, and automatic geocoding for missing coordinates.
- **Printable Summary / PDF**: Click **Print** to open `PrintPreviewModal` with a clean day-by-day layout formatted with `@media print` styles for browser printing or saving as PDF.
- **US State Presets & Saved Routes**: Load curated itineraries from `src/data/usStatesData.ts`, or save/reload/delete personal routes in `localStorage` from the **Control Panel**.

---

## Offline Support (PWA)

- Installable Progressive Web App with a generated service worker (`vite-plugin-pwa` / Workbox) and app icons in `public/`.
- Status banner (`OfflineNotice`) indicates offline state and confirms when the app is ready for offline use.
- **Offline Cache** card in the Control Panel displays cached map tile count, lets you refresh stats, and provides a button to clear cached map tiles.
- Cached assets remain available offline while AI chat and live geocoding display clear offline notices until connectivity returns.
