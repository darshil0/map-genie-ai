/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Place, TravelMode } from "../types";

export function getPlaceDay(place: Place): number {
  return typeof place.day === "number" &&
    Number.isFinite(place.day) &&
    place.day >= 1
    ? Math.min(30, Math.floor(place.day))
    : 1;
}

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
 * Sums intra-day route distances separately so multi-day totals do not include
 * artificial jumps between the last stop of one day and the first stop of the next.
 */
export function computeTotalDistanceByDayKm(places: Place[]): number | null {
  const byDay = new Map<number, Place[]>();
  places.forEach((place) => {
    const day = getPlaceDay(place);
    const list = byDay.get(day) ?? [];
    list.push(place);
    byDay.set(day, list);
  });

  let total = 0;
  let count = 0;
  byDay.forEach((dayStops) => {
    const dayDist = computeTotalDistanceKm(dayStops);
    if (dayDist !== null && Number.isFinite(dayDist)) {
      total += dayDist;
      count += 1;
    }
  });
  return count > 0 ? total : null;
}

/**
 * Estimates travel duration in minutes from straight-line km with a mild detour factor.
 */
export function estimateTravelMinutes(
  distanceKm: number,
  mode: TravelMode,
): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 0;
  const detourFactor = 1.25;
  const speedKmH = mode === "walking" ? 4.8 : 35;
  const rawMinutes = ((distanceKm * detourFactor) / speedKmH) * 60;
  return Math.max(1, Math.round(rawMinutes));
}

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "0 min";
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded} min`;
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

function pairDistanceKm(a: Place, b: Place): number {
  return haversineDistanceKm(
    a.latitude as number,
    a.longitude as number,
    b.latitude as number,
    b.longitude as number,
  );
}

function pathLengthKm(list: Place[]): number {
  let sum = 0;
  for (let i = 1; i < list.length; i += 1) {
    sum += pairDistanceKm(list[i - 1], list[i]);
  }
  return sum;
}

/**
 * Reorders stops using nearest-neighbor + 2-opt refinement while keeping the first
 * plottable stop anchored. Stops lacking valid coordinates remain at the end.
 */
export function optimizeRouteOrder(places: Place[]): Place[] {
  const plottable = places.filter((p) =>
    hasValidCoordinates(p.latitude, p.longitude),
  );
  const unplottable = places.filter(
    (p) => !hasValidCoordinates(p.latitude, p.longitude),
  );

  if (plottable.length <= 2) {
    return [...plottable, ...unplottable];
  }

  // Nearest-neighbor starting from index 0
  const remaining = plottable.slice(1);
  const ordered: Place[] = [plottable[0]];

  while (remaining.length > 0) {
    const current = ordered[ordered.length - 1];
    let bestIdx = 0;
    let bestDist = pairDistanceKm(current, remaining[0]);
    for (let i = 1; i < remaining.length; i += 1) {
      const dist = pairDistanceKm(current, remaining[i]);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    ordered.push(remaining.splice(bestIdx, 1)[0]);
  }

  // Open-path 2-opt improvement keeping index 0 anchored
  let improved = true;
  let bestLength = pathLengthKm(ordered);
  let iterations = 0;
  while (improved && iterations < 50) {
    improved = false;
    iterations += 1;
    for (let i = 1; i < ordered.length - 1; i += 1) {
      for (let k = i + 1; k < ordered.length; k += 1) {
        const candidate = [
          ...ordered.slice(0, i),
          ...ordered.slice(i, k + 1).reverse(),
          ...ordered.slice(k + 1),
        ];
        const candidateLen = pathLengthKm(candidate);
        if (candidateLen + 1e-6 < bestLength) {
          ordered.splice(0, ordered.length, ...candidate);
          bestLength = candidateLen;
          improved = true;
        }
      }
    }
  }

  return [...ordered, ...unplottable];
}

/**
 * Optimizes each day's stops separately when viewing all days, or a single target day.
 */
export function optimizePlacesByDay(
  places: Place[],
  targetDay: number | null,
): Place[] {
  if (targetDay !== null) {
    const dayStops = places.filter((p) => getPlaceDay(p) === targetDay);
    const optimized = optimizeRouteOrder(dayStops);
    let idx = 0;
    return places.map((p) =>
      getPlaceDay(p) === targetDay ? optimized[idx++] : p,
    );
  }

  const dayMap = new Map<number, Place[]>();
  places.forEach((p) => {
    const day = getPlaceDay(p);
    const group = dayMap.get(day) ?? [];
    group.push(p);
    dayMap.set(day, group);
  });

  const optimizedGroups = new Map<number, Place[]>();
  dayMap.forEach((group, day) => {
    optimizedGroups.set(day, optimizeRouteOrder(group));
  });

  const cursors = new Map<number, number>();
  return places.map((p) => {
    const day = getPlaceDay(p);
    const cursor = cursors.get(day) ?? 0;
    cursors.set(day, cursor + 1);
    return (optimizedGroups.get(day) ?? [p])[cursor];
  });
}

function placeToMapsParam(place: Place): string {
  if (
    hasValidCoordinates(place.latitude, place.longitude) &&
    place.latitude !== null &&
    place.longitude !== null
  ) {
    return `${place.latitude},${place.longitude}`;
  }
  return `${place.name} ${place.address}`.trim();
}

/**
 * Builds a safe outbound Google Maps directions URL for a place.
 */
export function buildGoogleMapsDirectionsUrl(place: Place): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(placeToMapsParam(place))}`;
}

/**
 * Builds a Google Maps multi-stop route URL (supports origin + destination + up to 9 waypoints).
 */
export function buildGoogleMapsMultiStopDirectionsUrl(
  places: Place[],
  mode: TravelMode = "walking",
): string | null {
  if (places.length === 0) return null;
  if (places.length === 1) {
    return `${buildGoogleMapsDirectionsUrl(places[0])}&travelmode=${mode}`;
  }

  const capped = places.slice(0, 11);
  const origin = placeToMapsParam(capped[0]);
  const destination = placeToMapsParam(capped[capped.length - 1]);
  const waypoints = capped.slice(1, -1).map(placeToMapsParam);

  const params = new URLSearchParams({
    api: "1",
    origin,
    destination,
    travelmode: mode,
  });
  if (waypoints.length > 0) {
    params.set("waypoints", waypoints.join("|"));
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
