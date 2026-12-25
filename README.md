# Map-Genie

Your AI-powered travel sidekick for discovering, scheduling, budgeting, and mapping itineraries—online or offline.

Turn prompts like *"cozy coffee shops in Amsterdam"* or *"hidden temples near Kyoto"* into multi-day plans with queued server-side geocoding, switchable map styles, route optimization, a 5-day weather forecast chart, trip budgeting, shareable links, and printable PDF summaries.

---

## Highlights

- **AI Discovery & Voice Input**: Gemini-powered recommendations (`append` / `replace` mode) plus independent voice-enabled map search and chat inputs.
- **Multi-Day Planning & Time Slots**: Group stops into Day 1, Day 2, etc., assign `HH:MM` time slots, filter by day, reassign days inline or via drag-and-drop, and undo/redo changes (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z`).
- **Routing & Optimization**: Nearest-neighbor + 2-opt **Optimize** button per day, walking/driving time estimates, accurate intra-day distance totals, per-stop **Directions**, and **Full route** multi-stop Google Maps links.
- **Interactive Map**: Switch between **Light**, **Street**, **Terrain**, and **Dark** styles, **Drop pin** anywhere to add exact coordinates, toggle route lines and coordinate grid, and filter by category.
- **Weather & Budget**: Live Open-Meteo weather with an expandable interactive **5-day forecast chart**, plus a persistent **Trip Budget Calculator** (`USD`, `EUR`, `GBP`, `JPY`).
- **Share, Print & Export**: Compact `#itinerary=` shareable web links, safe JSON import/export (2 MB limit), printable/PDF trip summary modal, US state presets, and saved routes.
- **Offline-Ready PWA**: Service worker caching for app assets, map tiles, fonts, and weather responses, with an offline banner and map tile cache controls.

For the full walkthrough and shortcuts, see **[docs/FEATURES.md](docs/FEATURES.md)**.

---

## Tech Stack

- **Frontend**: React 19, TypeScript (`strict`), Vite 6, Tailwind CSS v4, Leaflet
- **Backend**: Express 4 on Node.js 22+
- **AI**: Google Gemini (`gemini-3.8-flash` default via `GEMINI_MODEL`, server-side only)
- **Geocoding & Weather**: OpenStreetMap Nominatim (queued `/api/geocode` proxy) and Open-Meteo
- **Offline**: `vite-plugin-pwa` (Workbox)

---

## Quick Start

### Prerequisites

- Node.js 22 or newer (`engines.node: ">=22.0.0"`)
- A Google Gemini API key from https://ai.google.dev/

### Setup

```bash
git clone https://github.com/darshil0/map-genie-ai.git
cd map-genie-ai
npm ci
cp .env.example .env   # Add your GEMINI_API_KEY
npm run dev            # Open http://localhost:3000
```

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#environment-variables) for all environment variables, Docker usage, and CI/CD details.

---

## Scripts

```bash
npm run dev     # Start Express + Vite middleware dev server (port 3000)
npm run build   # Build client (dist/client) and server (dist/server.cjs)
npm run start   # Run production server serving only dist/client
npm run lint    # Strict TypeScript check (tsc --noEmit)
npm test        # Run unit and mocked Express integration tests
npm run clean   # Remove dist/
```

---

## Documentation

| Guide | Description |
| --- | --- |
| [docs/README.md](docs/README.md) | Full documentation index |
| [docs/FEATURES.md](docs/FEATURES.md) | User guide for planner, routing, map styles, weather, budget, sharing, printing, and PWA |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Project layout, state/undo-redo design, routing math, `localStorage` keys, and caching |
| [docs/API.md](docs/API.md) | `GET /api/health`, `GET /api/geocode`, and `POST /api/chat` specs |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Env vars, Docker, testing, CI/CD, and security notes |
| [CHANGELOG.md](CHANGELOG.md) | Release history and unreleased changes |

---

## Contributing

1. Fork the repository and create a feature branch.
2. Make your changes and update relevant docs under `docs/`.
3. Verify with `npm run lint`, `npm run build`, and `npm test`.
4. Open a pull request.

---

## License

MIT — see [LICENSE](LICENSE) for details.
