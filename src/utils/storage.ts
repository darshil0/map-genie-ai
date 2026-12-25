/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BudgetCurrency,
  MapLocation,
  Message,
  Place,
  SavedRoute,
  TripBudget,
} from "../types";

export const STORAGE_KEYS = {
  messages: "map_genie_messages",
  places: "map_genie_places",
  location: "map_genie_location",
  savedRoutes: "map_genie_custom_saved_routes",
  budget: "map_genie_budget",
  mapStyle: "map_genie_map_style",
  travelMode: "map_genie_travel_mode",
} as const;

export const DEFAULT_TRIP_BUDGET: TripBudget = {
  days: 3,
  travelers: 1,
  currency: "USD",
  accommodationPerNight: 140,
  diningPerPersonDay: 55,
  activitiesPerPerson: 75,
};

const VALID_CURRENCIES = new Set<BudgetCurrency>(["USD", "EUR", "GBP", "JPY"]);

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

export function safeGetStorageItem(key: string): string | null {
  try {
    return typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function safeSetStorageItem(key: string, value: string): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or privacy-mode access errors
  }
}

export function safeRemoveStorageItem(key: string): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage privacy-mode access errors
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
  const rawDay = obj.day;
  const normalizedDay =
    typeof rawDay === "number" && Number.isFinite(rawDay) && rawDay >= 1
      ? Math.min(30, Math.floor(rawDay))
      : undefined;
  const rawTime = obj.timeSlot;
  const normalizedTime =
    typeof rawTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(rawTime.trim())
      ? rawTime.trim()
      : undefined;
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
    ...(normalizedDay !== undefined ? { day: normalizedDay } : {}),
    ...(normalizedTime !== undefined ? { timeSlot: normalizedTime } : {}),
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

function clampNonNegative(value: unknown, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(0, Math.round(value)));
}

export function normalizeTripBudget(value: unknown): TripBudget {
  if (typeof value !== "object" || value === null) return { ...DEFAULT_TRIP_BUDGET };
  const obj = value as Record<string, unknown>;
  const currency =
    typeof obj.currency === "string" &&
    VALID_CURRENCIES.has(obj.currency as BudgetCurrency)
      ? (obj.currency as BudgetCurrency)
      : DEFAULT_TRIP_BUDGET.currency;

  return {
    days: Math.max(1, clampNonNegative(obj.days, 30, DEFAULT_TRIP_BUDGET.days)),
    travelers: Math.max(
      1,
      clampNonNegative(obj.travelers, 20, DEFAULT_TRIP_BUDGET.travelers),
    ),
    currency,
    accommodationPerNight: clampNonNegative(
      obj.accommodationPerNight,
      1000000,
      DEFAULT_TRIP_BUDGET.accommodationPerNight,
    ),
    diningPerPersonDay: clampNonNegative(
      obj.diningPerPersonDay,
      1000000,
      DEFAULT_TRIP_BUDGET.diningPerPersonDay,
    ),
    activitiesPerPerson: clampNonNegative(
      obj.activitiesPerPerson,
      1000000,
      DEFAULT_TRIP_BUDGET.activitiesPerPerson,
    ),
  };
}
