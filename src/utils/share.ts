/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MapLocation, Place } from "../types";
import { hasValidCoordinates } from "./route";
import { isValidLat, isValidLng, isValidLocation, normalizePlace, safeJsonParse } from "./storage";

export const SHARE_HASH_PREFIX = "#itinerary=";
export const MAX_SHARE_ENCODED_LENGTH = 16000;
export const MAX_SHARED_PLACES = 50;

interface CompactPlace {
  i: string;
  n: string;
  a: string;
  c: string;
  e: string;
  d?: string;
  w?: string;
  la?: number;
  lo?: number;
  dy?: number;
  t?: string;
}

interface CompactSharePayload {
  v: 1;
  c?: [string, number, number];
  p: CompactPlace[];
}

export interface SharedItinerary {
  places: Place[];
  centerLocation: MapLocation | null;
}

export interface ShareUrlResult {
  url: string;
  tooLong: boolean;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9\-_]+$/.test(input)) return null;
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const mod = padded.length % 4;
  if (mod === 1) return null;
  const full = mod === 0 ? padded : `${padded}${"=".repeat(4 - mod)}`;
  try {
    const binary = atob(full);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function clampString(value: string, maxLen: number): string {
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

/**
 * Encodes the current itinerary into a compact UTF-8-safe Base64URL hash fragment.
 * Uses the URL fragment so shared route data stays client-side and out of server logs.
 */
export function encodeItineraryToHash(
  places: Place[],
  centerLocation: MapLocation | null,
): { hash: string; tooLong: boolean } {
  const compactPlaces: CompactPlace[] = places
    .slice(0, MAX_SHARED_PLACES)
    .map((p) => {
      const entry: CompactPlace = {
        i: clampString(p.id, 64),
        n: clampString(p.name, 160),
        a: clampString(p.address, 260),
        c: clampString(p.category || "custom", 40),
        e: clampString(p.emoji || "📍", 12),
      };
      if (p.description) entry.d = clampString(p.description, 400);
      if (p.whyMatch) entry.w = clampString(p.whyMatch, 240);
      if (
        hasValidCoordinates(p.latitude, p.longitude) &&
        p.latitude !== null &&
        p.longitude !== null
      ) {
        entry.la = Number(p.latitude.toFixed(5));
        entry.lo = Number(p.longitude.toFixed(5));
      }
      if (typeof p.day === "number" && p.day >= 2) {
        entry.dy = Math.min(30, Math.floor(p.day));
      }
      if (p.timeSlot) {
        entry.t = clampString(p.timeSlot, 8);
      }
      return entry;
    });

  const payload: CompactSharePayload = {
    v: 1,
    p: compactPlaces,
  };

  if (centerLocation && isValidLocation(centerLocation)) {
    payload.c = [
      clampString(centerLocation.name, 160),
      Number(centerLocation.latitude.toFixed(5)),
      Number(centerLocation.longitude.toFixed(5)),
    ];
  }

  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const encoded = bytesToBase64Url(bytes);
  return {
    hash: `${SHARE_HASH_PREFIX}${encoded}`,
    tooLong: encoded.length > MAX_SHARE_ENCODED_LENGTH,
  };
}

/**
 * Builds a complete shareable web link using the current page origin and path.
 */
export function buildShareUrl(
  places: Place[],
  centerLocation: MapLocation | null,
  baseUrl?: string,
): ShareUrlResult {
  const { hash, tooLong } = encodeItineraryToHash(places, centerLocation);
  const originAndPath =
    baseUrl ??
    `${window.location.origin}${window.location.pathname}${window.location.search}`;
  return {
    url: `${originAndPath}${hash}`,
    tooLong,
  };
}

/**
 * Safely decodes and validates a shared itinerary from a URL hash fragment.
 * Returns null if no share hash is present or if the payload is malformed or oversized.
 */
export function decodeItineraryFromHash(hash: string): SharedItinerary | null {
  if (!hash || !hash.startsWith(SHARE_HASH_PREFIX)) return null;
  const encoded = hash.slice(SHARE_HASH_PREFIX.length).trim();
  if (!encoded || encoded.length > MAX_SHARE_ENCODED_LENGTH) return null;

  const bytes = base64UrlToBytes(encoded);
  if (!bytes) return null;

  let jsonText: string;
  try {
    jsonText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }

  const parsed = safeJsonParse(jsonText);
  if (typeof parsed !== "object" || parsed === null) return null;

  const obj = parsed as Record<string, unknown>;
  if (obj.v !== 1 || !Array.isArray(obj.p)) return null;

  const seenIds = new Set<string>();
  const places: Place[] = [];

  obj.p.slice(0, MAX_SHARED_PLACES).forEach((raw, idx) => {
    if (typeof raw !== "object" || raw === null) return;
    const item = raw as Record<string, unknown>;
    const rawId = typeof item.i === "string" && item.i.trim() ? item.i : `shared-${idx}`;
    const uniqueId = seenIds.has(rawId) ? `${rawId}-${idx}` : rawId;
    seenIds.add(uniqueId);

    const hasCoords = isValidLat(item.la) && isValidLng(item.lo);
    const normalized = normalizePlace({
      id: clampString(uniqueId, 80),
      name: typeof item.n === "string" ? clampString(item.n, 160) : undefined,
      address: typeof item.a === "string" ? clampString(item.a, 260) : undefined,
      category: typeof item.c === "string" ? clampString(item.c, 40) : "custom",
      emoji: typeof item.e === "string" ? clampString(item.e, 12) : "📍",
      description: typeof item.d === "string" ? clampString(item.d, 400) : "",
      whyMatch: typeof item.w === "string" ? clampString(item.w, 240) : "",
      latitude: hasCoords ? item.la : null,
      longitude: hasCoords ? item.lo : null,
      geocodingStatus: hasCoords ? "success" : "loading",
      day: typeof item.dy === "number" ? item.dy : undefined,
      timeSlot: typeof item.t === "string" ? item.t : undefined,
    });

    if (normalized) {
      places.push(normalized);
    }
  });

  if (places.length === 0) return null;

  let centerLocation: MapLocation | null = null;
  if (
    Array.isArray(obj.c) &&
    obj.c.length === 3 &&
    typeof obj.c[0] === "string" &&
    isValidLat(obj.c[1]) &&
    isValidLng(obj.c[2])
  ) {
    centerLocation = {
      name: clampString(obj.c[0], 160),
      latitude: obj.c[1],
      longitude: obj.c[2],
    };
  }

  return { places, centerLocation };
}

/**
 * Copies text to the clipboard with a fallback suitable for sandboxed iframes.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy inside restricted iframe contexts
    }
  }

  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}
