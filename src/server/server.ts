/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response, NextFunction } from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const DEFAULT_PORT = 3000;
const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_ITEMS = 20;
const MAX_HISTORY_TEXT_LENGTH = 2000;
const MAX_LOCATION_NAME_LENGTH = 200;
const MAX_GEOCODE_QUERY_LENGTH = 300;
const GEMINI_TIMEOUT_MS = 30_000;
const NOMINATIM_TIMEOUT_MS = 8_000;
const NOMINATIM_MIN_INTERVAL_MS = 1_000;
const GEOCODE_CACHE_TTL_MS = 60 * 60 * 1_000;
const GEOCODE_MISS_CACHE_TTL_MS = 2 * 60 * 1_000;
const GEOCODE_CACHE_MAX_ENTRIES = 500;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 10;

const BLOCKED_STATIC_EXTS = new Set([".cjs", ".ts", ".tsx", ".map", ".env"]);

function parsePort(raw: string | undefined): number {
  if (!raw) return DEFAULT_PORT;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    return DEFAULT_PORT;
  }
  return parsed;
}

function getGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_GEMINI_MODEL;
}

function getNominatimUserAgent(): string {
  const contact = process.env.NOMINATIM_CONTACT?.trim();
  if (contact && contact.length > 0) {
    return `MapGenieTravelApp/1.0 (${contact})`;
  }
  return "MapGenieTravelApp/1.0 (https://github.com/darshil0/map-genie-ai)";
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidLat(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= -90 && value <= 90;
}

function isValidLng(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= -180 && value <= 180;
}

interface ValidatedHistoryEntry {
  sender: "user" | "assistant";
  text: string;
}

interface ValidatedLocation {
  name: string;
  latitude: number;
  longitude: number;
}

interface ValidatedChatBody {
  message: string;
  history: ValidatedHistoryEntry[];
  currentLocation: ValidatedLocation | null;
}

interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

function validateChatRequest(body: unknown): ValidationResult<ValidatedChatBody> {
  if (!isPlainObject(body)) {
    return { ok: false, error: "Invalid request payload." };
  }

  const rawMessage = body.message;
  if (typeof rawMessage !== "string") {
    return { ok: false, error: "Message must be a non-empty string." };
  }
  const message = rawMessage.trim();
  if (message.length < 1 || message.length > MAX_MESSAGE_LENGTH) {
    return { ok: false, error: `Message must be between 1 and ${MAX_MESSAGE_LENGTH} characters.` };
  }

  const rawHistory = body.history;
  const history: ValidatedHistoryEntry[] = [];
  if (rawHistory !== undefined && rawHistory !== null) {
    if (!Array.isArray(rawHistory)) {
      return { ok: false, error: "History must be an array." };
    }
    const recent = rawHistory.slice(-MAX_HISTORY_ITEMS);
    for (const item of recent) {
      if (!isPlainObject(item)) {
        return { ok: false, error: "Each history item must be an object." };
      }
      if (item.sender !== "user" && item.sender !== "assistant") {
        return { ok: false, error: "History item sender must be 'user' or 'assistant'." };
      }
      if (typeof item.text !== "string") {
        return { ok: false, error: "History item text must be a string." };
      }
      history.push({
        sender: item.sender,
        text: item.text.slice(0, MAX_HISTORY_TEXT_LENGTH),
      });
    }
  }

  const rawLoc = body.currentLocation;
  let currentLocation: ValidatedLocation | null = null;
  if (rawLoc !== undefined && rawLoc !== null) {
    if (!isPlainObject(rawLoc)) {
      return { ok: false, error: "Location must be an object." };
    }
    if (!isValidLat(rawLoc.latitude) || !isValidLng(rawLoc.longitude)) {
      return { ok: false, error: "Location coordinates are out of range." };
    }
    const name =
      typeof rawLoc.name === "string"
        ? rawLoc.name.trim().slice(0, MAX_LOCATION_NAME_LENGTH)
        : "";
    currentLocation = {
      name,
      latitude: rawLoc.latitude,
      longitude: rawLoc.longitude,
    };
  }

  return {
    ok: true,
    data: { message, history, currentLocation },
  };
}

interface ValidatedModelSpot {
  name: string;
  description: string;
  whyMatch: string;
  emoji: string;
  address: string;
  category: string;
}

interface ValidatedModelResponse {
  mode: "append" | "replace";
  resolvedLocation: ValidatedLocation;
  aiResponseText: string;
  spots: ValidatedModelSpot[];
}

function validateModelResponse(payload: unknown): ValidatedModelResponse | null {
  if (!isPlainObject(payload)) return null;

  if (payload.mode !== "append" && payload.mode !== "replace") return null;

  const loc = payload.resolvedLocation;
  if (!isPlainObject(loc)) return null;
  if (typeof loc.name !== "string" || loc.name.trim().length === 0) return null;
  if (!isValidLat(loc.latitude) || !isValidLng(loc.longitude)) return null;

  if (typeof payload.aiResponseText !== "string") return null;
  if (!Array.isArray(payload.spots)) return null;

  const spots: ValidatedModelSpot[] = [];
  for (const item of payload.spots) {
    if (!isPlainObject(item)) return null;
    if (
      typeof item.name !== "string" ||
      typeof item.description !== "string" ||
      typeof item.whyMatch !== "string" ||
      typeof item.emoji !== "string" ||
      typeof item.address !== "string" ||
      typeof item.category !== "string"
    ) {
      return null;
    }
    spots.push({
      name: item.name,
      description: item.description,
      whyMatch: item.whyMatch,
      emoji: item.emoji,
      address: item.address,
      category: item.category,
    });
  }

  return {
    mode: payload.mode,
    resolvedLocation: {
      name: loc.name.trim(),
      latitude: loc.latitude,
      longitude: loc.longitude,
    },
    aiResponseText: payload.aiResponseText,
    spots,
  };
}

// Per-IP sliding-window rate limiter with expired-entry cleanup
interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

function purgeExpiredRateLimits(now: number): void {
  for (const [key, entry] of rateLimitStore.entries()) {
    if (entry.resetAt <= now) {
      rateLimitStore.delete(key);
    }
  }
}

const sweepTimer = setInterval(() => purgeExpiredRateLimits(Date.now()), RATE_LIMIT_WINDOW_MS);
sweepTimer.unref?.();

function chatRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const now = Date.now();
  purgeExpiredRateLimits(now);

  const clientIp = req.ip || req.socket.remoteAddress || "unknown";
  const existing = rateLimitStore.get(clientIp);

  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(clientIp, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    next();
    return;
  }

  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    res.setHeader("Retry-After", String(retryAfterSec));
    res.status(429).json({
      error: "Too many requests. Please wait a minute before trying again.",
    });
    return;
  }

  existing.count += 1;
  next();
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const timeoutError = new Error("Upstream request timed out");
      timeoutError.name = "TimeoutError";
      reject(timeoutError);
    }, ms);
    timer.unref?.();

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

// ============================================================================
// Server-side Nominatim Geocode Queue (1 req/s shared) + Cache + Timeout
// ============================================================================

interface GeocodeCoords {
  latitude: number;
  longitude: number;
}

interface GeocodeCacheEntry {
  coords: GeocodeCoords | null;
  expiresAt: number;
}

interface GeocodeQueueTask {
  normalizedQuery: string;
  rawQuery: string;
  resolve: (result: { status: number; body: Record<string, unknown> }) => void;
}

const geocodeCache = new Map<string, GeocodeCacheEntry>();
const geocodeQueue: GeocodeQueueTask[] = [];
let geocodeQueueRunning = false;
let lastNominatimCallAt = 0;

function readGeocodeCache(key: string): { hit: boolean; coords: GeocodeCoords | null } {
  const entry = geocodeCache.get(key);
  if (!entry) return { hit: false, coords: null };
  if (entry.expiresAt <= Date.now()) {
    geocodeCache.delete(key);
    return { hit: false, coords: null };
  }
  return { hit: true, coords: entry.coords };
}

function writeGeocodeCache(key: string, coords: GeocodeCoords | null): void {
  if (geocodeCache.size >= GEOCODE_CACHE_MAX_ENTRIES) {
    const oldestKey = geocodeCache.keys().next().value;
    if (oldestKey !== undefined) {
      geocodeCache.delete(oldestKey);
    }
  }
  const ttl = coords ? GEOCODE_CACHE_TTL_MS : GEOCODE_MISS_CACHE_TTL_MS;
  geocodeCache.set(key, {
    coords,
    expiresAt: Date.now() + ttl,
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    timer.unref?.();
  });
}

async function fetchNominatim(query: string): Promise<{ status: number; body: Record<string, unknown> }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), NOMINATIM_TIMEOUT_MS);
  timeoutId.unref?.();

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": getNominatimUserAgent(),
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return { status: 502, body: { error: "Geocoding service returned an error." } };
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      return { status: 502, body: { error: "Geocoding service returned an invalid response." } };
    }

    if (!Array.isArray(data) || data.length === 0) {
      return { status: 404, body: { error: "Location not found." } };
    }

    const first = data[0];
    if (!isPlainObject(first)) {
      return { status: 404, body: { error: "Location not found." } };
    }

    const lat = Number(first.lat);
    const lng = Number(first.lon);
    if (!isValidLat(lat) || !isValidLng(lng)) {
      return { status: 404, body: { error: "Location coordinates were invalid." } };
    }

    return { status: 200, body: { latitude: lat, longitude: lng } };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      return { status: 504, body: { error: "Geocoding request timed out." } };
    }
    return { status: 502, body: { error: "Geocoding service is unavailable." } };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function drainGeocodeQueue(): Promise<void> {
  if (geocodeQueueRunning) return;
  geocodeQueueRunning = true;

  try {
    while (geocodeQueue.length > 0) {
      const task = geocodeQueue.shift();
      if (!task) continue;

      const cached = readGeocodeCache(task.normalizedQuery);
      if (cached.hit) {
        if (cached.coords) {
          task.resolve({ status: 200, body: { ...cached.coords } });
        } else {
          task.resolve({ status: 404, body: { error: "Location not found." } });
        }
        continue;
      }

      const elapsed = Date.now() - lastNominatimCallAt;
      if (lastNominatimCallAt > 0 && elapsed < NOMINATIM_MIN_INTERVAL_MS) {
        await sleep(NOMINATIM_MIN_INTERVAL_MS - elapsed);
      }

      lastNominatimCallAt = Date.now();
      const result = await fetchNominatim(task.rawQuery);

      if (result.status === 200) {
        writeGeocodeCache(task.normalizedQuery, {
          latitude: result.body.latitude as number,
          longitude: result.body.longitude as number,
        });
      } else if (result.status === 404) {
        writeGeocodeCache(task.normalizedQuery, null);
      }

      task.resolve(result);
    }
  } finally {
    geocodeQueueRunning = false;
  }
}

function enqueueGeocode(rawQuery: string): Promise<{ status: number; body: Record<string, unknown> }> {
  const normalizedQuery = rawQuery.trim().toLowerCase();
  const cached = readGeocodeCache(normalizedQuery);
  if (cached.hit) {
    if (cached.coords) {
      return Promise.resolve({ status: 200, body: { ...cached.coords } });
    }
    return Promise.resolve({ status: 404, body: { error: "Location not found." } });
  }

  return new Promise((resolve) => {
    geocodeQueue.push({ normalizedQuery, rawQuery: rawQuery.trim(), resolve });
    void drainGeocodeQueue();
  });
}

// Lazy loader for GoogleGenAI to avoid crashing at startup if the API key is absent
export interface GeminiContentClient {
  models: {
    generateContent: (params: {
      model: string;
      contents: string;
      config: Record<string, unknown>;
    }) => Promise<{ text?: string }>;
  };
}

let aiClient: GeminiContentClient | null = null;

export function setGeminiClientForTesting(client: GeminiContentClient | null): void {
  aiClient = client;
}

export function resetServerStateForTesting(): void {
  rateLimitStore.clear();
  geocodeCache.clear();
  lastNominatimCallAt = 0;
}

function getGeminiClient(): GeminiContentClient | null {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return null;
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Define JSON Schema for Gemini travel companion suggestion formatting
const ResponseSchema = {
  type: Type.OBJECT,
  properties: {
    mode: {
      type: Type.STRING,
      enum: ["append", "replace"],
      description:
        "Use 'append' when the user is refining or adding more stops near the current itinerary/location; use 'replace' when starting a new search or switching to a different city/destination.",
    },
    resolvedLocation: {
      type: Type.OBJECT,
      properties: {
        name: {
          type: Type.STRING,
          description:
            "Detailed visual location name, city, and optional region (e.g. Kyoto, Japan)",
        },
        latitude: {
          type: Type.NUMBER,
          description:
            "Approximate latitude centroid of this city (neutral backup value)",
        },
        longitude: {
          type: Type.NUMBER,
          description: "Approximate longitude centroid of this city",
        },
      },
      required: ["name", "latitude", "longitude"],
    },
    aiResponseText: {
      type: Type.STRING,
      description:
        "Local expert narrative explaining choices, answering user context, adding friendly insider recommendations.",
    },
    spots: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: "Official place name" },
          description: {
            type: Type.STRING,
            description:
              "Fascinating local tidbit, opening hours recommendation, or context",
          },
          whyMatch: {
            type: Type.STRING,
            description:
              "Explains precisely why it connects to the requested vibe or theme",
          },
          emoji: {
            type: Type.STRING,
            description:
              "Single descriptive emoji representing this specific place category (e.g. 🏮, ☕, 🏰, 🌳, 🍣)",
          },
          address: {
            type: Type.STRING,
            description:
              "Highly specific geocodable location query including name, street address or cross street, city, country",
          },
          category: {
            type: Type.STRING,
            description:
              "Place category such as cafe, restaurant, museum, temple, park, scenic-overlook, historic",
          },
        },
        required: [
          "name",
          "description",
          "whyMatch",
          "emoji",
          "address",
          "category",
        ],
      },
    },
  },
  required: ["mode", "resolvedLocation", "aiResponseText", "spots"],
};

export const app = express();
const PORT = parsePort(process.env.PORT);

app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));

// Malformed JSON error handler
app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
  if (
    err instanceof SyntaxError &&
    typeof (err as { status?: unknown }).status === "number" &&
    (err as { status?: number }).status === 400 &&
    "body" in err
  ) {
    res.status(400).json({ error: "Invalid JSON payload." });
    return;
  }
  next(err);
});

// Minimal request logger (never logs keys or message bodies)
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// API: Health probe
app.get("/api/health", (_req, res) => {
  res.json({ status: "healthy", timestamp: new Date().toISOString() });
});

// API: Queued server-side Nominatim geocoding proxy (max 1 req/s, cached)
app.get("/api/geocode", async (req, res) => {
  const rawQuery = req.query.q;
  if (typeof rawQuery !== "string") {
    res.status(400).json({ error: "Query parameter 'q' is required." });
    return;
  }

  const trimmed = rawQuery.trim();
  if (trimmed.length < 1 || trimmed.length > MAX_GEOCODE_QUERY_LENGTH) {
    res
      .status(400)
      .json({ error: `Query parameter 'q' must be between 1 and ${MAX_GEOCODE_QUERY_LENGTH} characters.` });
    return;
  }

  const result = await enqueueGeocode(trimmed);
  res.status(result.status).json(result.body);
});

// API: Core chat and place suggestion route
app.post("/api/chat", chatRateLimiter, async (req, res) => {
  const validation = validateChatRequest(req.body);
  if (!validation.ok || !validation.data) {
    res.status(400).json({ error: validation.error || "Invalid request payload." });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({ error: "Service is temporarily unavailable." });
    return;
  }

  const { message, history, currentLocation } = validation.data;

  const formattedHistory = history
    .map((h) => `${h.sender === "user" ? "User" : "Assistant"}: ${h.text}`)
    .join("\n");

  const promptText = `
User Location Hint: ${currentLocation ? JSON.stringify(currentLocation) : "Not provided."}

Previous Conversation History:
${formattedHistory ? formattedHistory : "No previous conversation."}

New User Prompt: "${message}"

As Map Genie, parse this input:
- Set "mode" to "append" if this is a follow-up refinement adding spots near the existing itinerary/city (e.g., 'parks nearby', 'also add coffee shops', 'places to sit after dinner').
- Set "mode" to "replace" if this is a fresh search or explicitly moves to a different city/destination.
Identify 4 to 6 real-world matching spots, and return clean JSON matching the required schema with precise Nominatim-geocodable addresses.
`;

  try {
    const modelResponse = await withTimeout(
      ai.models.generateContent({
        model: getGeminiModel(),
        contents: promptText,
        config: {
          systemInstruction: `You are Map Genie, an AI Travel Sidekick. You specialize in receiving chat inputs (e.g., 'cozy coffee shops in Amsterdam', 'hidden temples near Kyoto') and extracting outstanding, highly localized places and cafes.
Set mode to "append" when refining or expanding the current itinerary in the same area, and "replace" when starting a new search or switching locations.
Maintain the local geographic context if the user follows up on previous suggestions. Do not switch locations unless the user specifically asks to search in a different city or region.
Always output standard JSON compliance according to the required schema. Ensure the address properties are descriptive query terms designed for geocoders (e.g. 'Ramen Sen No Kaze, Nakagyo Ward, Kyoto, Japan').`,
          responseMimeType: "application/json",
          responseSchema: ResponseSchema,
          temperature: 0.7,
        },
      }),
      GEMINI_TIMEOUT_MS,
    );

    const textOutput = modelResponse.text;
    if (!textOutput) {
      res.status(502).json({ error: "Failed to generate suggestions." });
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(textOutput.trim());
    } catch {
      res.status(502).json({ error: "Received an invalid response from the AI service." });
      return;
    }

    const validatedResponse = validateModelResponse(parsed);
    if (!validatedResponse) {
      res.status(502).json({ error: "Received an unexpected response format from the AI service." });
      return;
    }

    res.json(validatedResponse);
  } catch (err: unknown) {
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    console.error(
      `[/api/chat] Request failed (${err instanceof Error ? err.name : "UnknownError"})`,
    );
    if (isTimeout) {
      res.status(504).json({ error: "The request timed out. Please try again." });
      return;
    }
    res.status(500).json({ error: "Unable to process your request right now." });
  }
});

// JSON 404 for unknown /api routes
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found." });
});

async function startServer() {
  const isProd =
    process.env.NODE_ENV === "production" ||
    process.env.MAP_GENIE_PRODUCTION === "true";

  if (!process.env.GEMINI_API_KEY) {
    console.warn("WARNING: GEMINI_API_KEY is not set. /api/chat will return 503 until configured.");
  }

  if (!isProd) {
    console.log("Starting server in development mode with Vite middleware.");
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting server in production mode. Serving dist/client.");
    const clientDistPath = path.resolve(process.cwd(), "dist", "client");
    app.use(
      express.static(clientDistPath, {
        dotfiles: "ignore",
        index: false,
      }),
    );
    app.get("*", (req, res) => {
      const normalizedPath = req.path.toLowerCase();
      const ext = path.extname(normalizedPath);
      if (
        normalizedPath.includes("..") ||
        normalizedPath.startsWith("/src/") ||
        BLOCKED_STATIC_EXTS.has(ext)
      ) {
        res.status(404).send("Not found");
        return;
      }
      res.sendFile(path.join(clientDistPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Map Genie is listening on http://localhost:${PORT}`);
  });
}

const isDirectEntry = process.argv[1]
  ? path.resolve(process.argv[1]).endsWith(path.join("src", "server", "server.ts")) ||
    path.basename(process.argv[1]) === "server.cjs"
  : false;

if (isDirectEntry) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err instanceof Error ? err.name : "UnknownError");
    process.exit(1);
  });
}
