/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Place } from "../types";

export function hasValidCoordinates(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): boolean {
  return (
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    typeof longitude === "number" &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * Great-circle distance in kilometers between two coordinates using the Haversine formula.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const earthRadiusKm = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export function formatDistance(km: number): string {
  const miles = km * 0.621371;
  const formattedMi = miles < 10 ? miles.toFixed(1) : Math.round(miles).toString();
  const formattedKm = km < 10 ? km.toFixed(1) : Math.round(km).toString();
  return `${formattedMi} mi (${formattedKm} km)`;
}

/**
 * Returns straight-line distance in km from place[i - 1] to place[i], or null when unavailable.
 */
export function computeLegDistancesKm(places: Place[]): Array<number | null> {
  return places.map((place, index) => {
    if (index === 0) return null;
    const prev = places[index - 1];
    if (
      !hasValidCoordinates(prev.latitude, prev.longitude) ||
      !hasValidCoordinates(place.latitude, place.longitude) ||
      prev.latitude === null ||
      prev.longitude === null ||
      place.latitude === null ||
      place.longitude === null
    ) {
      return null;
    }
    return haversineDistanceKm(
      prev.latitude,
      prev.longitude,
      place.latitude,
      place.longitude,
    );
  });
}

export function computeTotalDistanceKm(places: Place[]): number | null {
  const legs = computeLegDistancesKm(places);
  let total = 0;
  let count = 0;
  for (const leg of legs) {
    if (leg !== null && Number.isFinite(leg)) {
      total += leg;
      count += 1;
    }
  }
  return count > 0 ? total : null;
}

/**
 * Builds a safe outbound Google Maps directions URL for a place.
 */
export function buildGoogleMapsDirectionsUrl(place: Place): string {
  const destination =
    hasValidCoordinates(place.latitude, place.longitude) &&
    place.latitude !== null &&
    place.longitude !== null
      ? `${place.latitude},${place.longitude}`
      : `${place.name} ${place.address}`.trim();
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}
