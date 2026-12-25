/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Interface representing resolved geocoded coordinates.
 */
export interface GeocodeResult {
  lat: number;
  lng: number;
}

function isValidLat(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= -90 && value <= 90;
}

function isValidLng(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= -180 && value <= 180;
}

/**
 * Geocodes a text address or venue query via the server's queued /api/geocode proxy.
 * Treats 0 as a valid coordinate. Returns null on failure or not found.
 */
export async function geocodeAddress(
  address: string,
): Promise<GeocodeResult | null> {
  const normalizedAddress = typeof address === "string" ? address.trim() : "";
  if (!normalizedAddress) {
    return null;
  }

  const controller = new AbortController();
  // Allow enough time for the server's shared 1 req/s queue when locating several spots at once.
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const queryUrl = `/api/geocode?q=${encodeURIComponent(normalizedAddress)}`;
    const response = await fetch(queryUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const json: unknown = await response.json();
    if (typeof json !== "object" || json === null) {
      return null;
    }

    const record = json as Record<string, unknown>;
    const lat = record.latitude;
    const lng = record.longitude;

    if (!isValidLat(lat) || !isValidLng(lng)) {
      return null;
    }

    return { lat, lng };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      console.warn("Geocoding request timed out.");
    }
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}
