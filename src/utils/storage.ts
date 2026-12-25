/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MapLocation, Message, Place, SavedRoute } from "../types";

export const STORAGE_KEYS = {
  messages: "map_genie_messages",
  places: "map_genie_places",
  location: "map_genie_location",
  savedRoutes: "map_genie_custom_saved_routes",
} as const;

const VALID_GEOCODING_STATUSES = new Set([
  "idle",
  "loading",
  "success",
  "error",
]);

export function isValidLat(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= -90 &&
    value <= 90
  );
}

export function isValidLng(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= -180 &&
    value <= 180
  );
}

export function safeJsonParse(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function isValidLocation(value: unknown): value is MapLocation {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.name === "string" &&
    isValidLat(obj.latitude) &&
    isValidLng(obj.longitude)
  );
}

export function isValidPlace(value: unknown): value is Place {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  const latValid = obj.latitude === null || isValidLat(obj.latitude);
  const lngValid = obj.longitude === null || isValidLng(obj.longitude);
  return (
    typeof obj.id === "string" &&
    typeof obj.name === "string" &&
    typeof obj.description === "string" &&
    typeof obj.whyMatch === "string" &&
    typeof obj.emoji === "string" &&
    typeof obj.address === "string" &&
    latValid &&
    lngValid &&
    typeof obj.geocodingStatus === "string" &&
    VALID_GEOCODING_STATUSES.has(obj.geocodingStatus) &&
    typeof obj.category === "string"
  );
}

export function normalizePlace(value: unknown): Place | null {
  if (typeof value !== "object" || value === null) return null;
  const obj = value as Record<string, unknown>;
  if (
    typeof obj.id !== "string" ||
    typeof obj.name !== "string" ||
    typeof obj.address !== "string"
  ) {
    return null;
  }
  const hasCoords = isValidLat(obj.latitude) && isValidLng(obj.longitude);
  const rawStatus =
    typeof obj.geocodingStatus === "string" &&
    VALID_GEOCODING_STATUSES.has(obj.geocodingStatus)
      ? (obj.geocodingStatus as Place["geocodingStatus"])
      : hasCoords
        ? "success"
        : "idle";
  const candidate: Place = {
    id: obj.id,
    name: obj.name,
    description: typeof obj.description === "string" ? obj.description : "",
    whyMatch: typeof obj.whyMatch === "string" ? obj.whyMatch : "",
    emoji: typeof obj.emoji === "string" ? obj.emoji : "📍",
    address: obj.address,
    latitude: hasCoords ? (obj.latitude as number) : null,
    longitude: hasCoords ? (obj.longitude as number) : null,
    geocodingStatus: rawStatus === "success" && !hasCoords ? "error" : rawStatus,
    category: typeof obj.category === "string" ? obj.category : "custom",
  };
  return isValidPlace(candidate) ? candidate : null;
}

export function isValidMessage(value: unknown): value is Message {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    (obj.sender === "user" || obj.sender === "assistant") &&
    typeof obj.text === "string" &&
    typeof obj.timestamp === "string"
  );
}

export function normalizeSavedRoute(value: unknown): SavedRoute | null {
  if (typeof value !== "object" || value === null) return null;
  const obj = value as Record<string, unknown>;
  if (typeof obj.name !== "string" || !Array.isArray(obj.places)) return null;
  const normalizedPlaces = obj.places
    .map(normalizePlace)
    .filter((p): p is Place => p !== null);
  const center =
    obj.centerLocation === null || obj.centerLocation === undefined
      ? null
      : isValidLocation(obj.centerLocation)
        ? obj.centerLocation
        : null;
  return {
    name: obj.name,
    places: normalizedPlaces,
    centerLocation: center,
  };
}
