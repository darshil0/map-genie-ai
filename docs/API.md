# API Reference

The Express server (`src/server/server.ts`) serves JSON endpoints under `/api/*`. Unknown `/api/*` paths return JSON `404`, and malformed JSON request bodies return JSON `400`.

---

## `GET /api/health`

Health probe for uptime monitoring and container checks.

**Response (`200`)**

```json
{
  "status": "healthy",
  "timestamp": "2026-12-25T12:00:00.000Z"
}
```

---

## `GET /api/geocode?q=<query>`

Server-side proxy to OpenStreetMap Nominatim.

- **Queueing**: Single shared FIFO queue rate-limited to **1 request/second**.
- **Caching**: Bounded in-memory cache (1-hour hit TTL, 2-minute miss TTL, max 500 entries).
- **Timeout**: 8 seconds upstream timeout.
- **Identification**: Sets `User-Agent` using `NOMINATIM_CONTACT` when configured.

### Parameters

| Name | In | Required | Constraints |
| --- | --- | --- | --- |
| `q` | query | Yes | Trimmed string, length `1`–`300` |

### Responses

- **`200`** — `{ "latitude": number, "longitude": number }` (`0` is treated as a valid coordinate)
- **`400`** — Missing or out-of-range `q`
- **`404`** — Location not found
- **`502`** — Upstream Nominatim error or malformed response
- **`504`** — Upstream request timed out

---

## `POST /api/chat`

Generates structured itinerary recommendations via Google Gemini (`GEMINI_MODEL`, defaulting to `gemini-3.8-flash`).

### Request Body

`Content-Type: application/json` (body size limit: `64kb`)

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

### Validation & Protections

- `message`: required string, `1`–`2000` characters after trimming.
- `history`: optional array of `{ sender: "user" | "assistant", text: string }`. Server keeps the last 20 entries and caps each `text` at `2000` characters.
- `currentLocation`: optional object with finite `latitude` in `[-90, 90]` and `longitude` in `[-180, 180]`.
- **Rate limit**: `10 requests/minute` per IP (`429` with `Retry-After` header).
- **Upstream timeout**: `30s` (`504`).
- **Response validation**: Strict JSON schema validation before returning; invalid model output returns `502`.

### Response (`200`)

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

| Field | Values / Notes |
| --- | --- |
| `mode` | `"replace"` (new destination/list) or `"append"` (follow-up refinement adding spots) |
| `resolvedLocation` | Optional city/area coordinates (`latitude`, `longitude`, `name`) |
| `aiResponseText` | Friendly summary shown in the Assistant chat |
| `spots[]` | Newly generated stops; client initializes coordinates to `null` and geocodes each asynchronously via `GET /api/geocode` |

### Error Statuses

- **`400`** — Invalid JSON or failed request validation
- **`429`** — Per-IP rate limit exceeded (`Retry-After` header included)
- **`502`** — Invalid or failed upstream Gemini response
- **`504`** — Upstream Gemini request timed out
