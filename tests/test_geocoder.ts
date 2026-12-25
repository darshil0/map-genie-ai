/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { geocodeAddress } from "../src/utils/geocoder";
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsMultiStopDirectionsUrl,
  computeLegDistancesKm,
  computeTotalDistanceByDayKm,
  computeTotalDistanceKm,
  estimateTravelMinutes,
  formatDuration,
  optimizePlacesByDay,
  optimizeRouteOrder,
} from "../src/utils/route";
import {
  buildShareUrl,
  decodeItineraryFromHash,
  encodeItineraryToHash,
} from "../src/utils/share";
import { Place } from "../src/types";

console.log("=========================================");
console.log("🔍 Running Geocoder Utility Tests...");
console.log("=========================================");

// Mock global fetch
const originalFetch = global.fetch;

async function testEmptyInput() {
  console.log("🧪 Test: Empty Input");
  const result = await geocodeAddress("");
  if (result === null) {
    console.log("✅ Passed: Empty input returned null.");
  } else {
    throw new Error("FAIL: Empty input should return null.");
  }
}

async function testFetchFailure() {
  console.log("🧪 Test: Fetch Failure (Network Error)");
  global.fetch = async () => {
    throw new Error("Network error");
  };

  const result = await geocodeAddress("Amsterdam");
  if (result === null) {
    console.log("✅ Passed: Fetch failure handled gracefully (returned null).");
  } else {
    throw new Error("FAIL: Fetch failure should return null.");
  }
}

async function testMalformedJson() {
  console.log("🧪 Test: Malformed JSON Response");
  global.fetch = async () =>
    ({
      ok: true,
      json: async () => ({ invalid: "json" }),
    }) as any;

  const result = await geocodeAddress("Amsterdam");
  if (result === null) {
    console.log("✅ Passed: Malformed JSON handled gracefully.");
  } else {
    throw new Error("FAIL: Malformed JSON should return null.");
  }
}

async function testApiErrorStatus() {
  console.log("🧪 Test: API Error Status (404)");
  global.fetch = async () =>
    ({
      ok: false,
      status: 404,
    }) as any;

  const result = await geocodeAddress("Amsterdam");
  if (result === null) {
    console.log("✅ Passed: 404 error handled gracefully.");
  } else {
    throw new Error("FAIL: 404 error should return null.");
  }
}

async function testSuccessfulGeocoding() {
  console.log("🧪 Test: Successful Geocoding");
  global.fetch = async () =>
    ({
      ok: true,
      json: async () => ({
        latitude: 52.3676,
        longitude: 4.9041,
      }),
    }) as any;

  const result = await geocodeAddress("Amsterdam");
  if (result && result.lat === 52.3676 && result.lng === 4.9041) {
    console.log("✅ Passed: Correctly parsed latitude and longitude.");
  } else {
    throw new Error(`FAIL: Unexpected result: ${JSON.stringify(result)}`);
  }

  console.log("🧪 Test: Zero Coordinates Treated as Valid");
  global.fetch = async () =>
    ({
      ok: true,
      json: async () => ({
        latitude: 0,
        longitude: 0,
      }),
    }) as any;

  const zeroResult = await geocodeAddress("Null Island");
  if (zeroResult && zeroResult.lat === 0 && zeroResult.lng === 0) {
    console.log("✅ Passed: (0, 0) treated as valid coordinates.");
  } else {
    throw new Error(`FAIL: Expected (0, 0), got ${JSON.stringify(zeroResult)}`);
  }
}

async function testRouteUtils() {
  console.log("🧪 Test: Route Distances & Google Maps Directions URL");
  const sample: Place[] = [
    {
      id: "a",
      name: "Null Island",
      description: "",
      whyMatch: "",
      emoji: "📍",
      address: "Atlantic Ocean",
      latitude: 0,
      longitude: 0,
      geocodingStatus: "success",
      category: "custom",
    },
    {
      id: "b",
      name: "One Degree North",
      description: "",
      whyMatch: "",
      emoji: "📍",
      address: "1N, 0E",
      latitude: 1,
      longitude: 0,
      geocodingStatus: "success",
      category: "custom",
    },
    {
      id: "c",
      name: "Unresolved Stop",
      description: "",
      whyMatch: "",
      emoji: "📍",
      address: "123 Example St, Kyoto",
      latitude: null,
      longitude: null,
      geocodingStatus: "error",
      category: "cafe",
    },
  ];

  const legs = computeLegDistancesKm(sample);
  if (legs[0] !== null || legs[2] !== null) {
    throw new Error(`FAIL: Expected null for first/unresolved legs, got ${JSON.stringify(legs)}`);
  }
  if (legs[1] === null || Math.abs(legs[1] - 111.19) > 0.5) {
    throw new Error(`FAIL: Expected ~111.19 km for 1 degree lat, got ${legs[1]}`);
  }
  const total = computeTotalDistanceKm(sample);
  if (total === null || Math.abs(total - 111.19) > 0.5) {
    throw new Error(`FAIL: Unexpected total distance ${total}`);
  }

  const coordUrl = buildGoogleMapsDirectionsUrl(sample[0]);
  if (coordUrl !== "https://www.google.com/maps/dir/?api=1&destination=0%2C0") {
    throw new Error(`FAIL: Unexpected coordinate directions URL: ${coordUrl}`);
  }
  const addrUrl = buildGoogleMapsDirectionsUrl(sample[2]);
  if (!addrUrl.startsWith("https://www.google.com/maps/dir/?api=1&destination=")) {
    throw new Error(`FAIL: Unexpected address directions URL: ${addrUrl}`);
  }

  // Travel duration estimates
  const walkMin = estimateTravelMinutes(1, "walking");
  const driveMin = estimateTravelMinutes(10, "driving");
  if (walkMin <= 0 || driveMin <= 0 || formatDuration(95) !== "1h 35m") {
    throw new Error(`FAIL: Unexpected travel time formatting: walk=${walkMin}, drive=${driveMin}`);
  }

  // Multi-stop Google Maps URL
  const multiUrl = buildGoogleMapsMultiStopDirectionsUrl(sample, "walking");
  if (
    !multiUrl ||
    !multiUrl.includes("origin=0%2C0") ||
    !multiUrl.includes("travelmode=walking") ||
    !multiUrl.includes("waypoints=")
  ) {
    throw new Error(`FAIL: Unexpected multi-stop directions URL: ${multiUrl}`);
  }

  // Shortest-order optimization should visit closer stop (1,0) before farther stop (5,0)
  const zigZag: Place[] = [
    { ...sample[0], id: "p0", latitude: 0, longitude: 0, day: 1 },
    { ...sample[0], id: "pFar", latitude: 5, longitude: 0, day: 1 },
    { ...sample[0], id: "pNear", latitude: 1, longitude: 0, day: 1 },
    { ...sample[2], id: "pUnresolved", day: 1 },
  ];
  const optimized = optimizeRouteOrder(zigZag);
  if (
    optimized[0].id !== "p0" ||
    optimized[1].id !== "pNear" ||
    optimized[2].id !== "pFar" ||
    optimized[3].id !== "pUnresolved"
  ) {
    throw new Error(`FAIL: Unexpected optimization order: ${optimized.map((p) => p.id).join(",")}`);
  }
  const byDay = optimizePlacesByDay(
    [
      ...zigZag.slice(0, 3),
      { ...sample[0], id: "d2a", latitude: 0, longitude: 0, day: 2 },
      { ...sample[0], id: "d2far", latitude: 4, longitude: 0, day: 2 },
      { ...sample[0], id: "d2near", latitude: 1, longitude: 0, day: 2 },
    ],
    2,
  );
  // Day 1 must stay untouched while Day 2 is optimized
  if (byDay[1].id !== "pFar" || byDay[4].id !== "d2near") {
    throw new Error(`FAIL: Day-scoped optimization mismatched: ${byDay.map((p) => p.id).join(",")}`);
  }

  // Multi-day total must exclude artificial jump from Day 1's last stop to Day 2's first stop
  const multiDayStops: Place[] = [
    { ...sample[0], id: "d1-1", latitude: 0, longitude: 0, day: 1 },
    { ...sample[0], id: "d1-2", latitude: 1, longitude: 0, day: 1 },
    { ...sample[0], id: "d2-1", latitude: 10, longitude: 0, day: 2 },
    { ...sample[0], id: "d2-2", latitude: 11, longitude: 0, day: 2 },
  ];
  const byDayDist = computeTotalDistanceByDayKm(multiDayStops);
  if (byDayDist === null || Math.abs(byDayDist - 222.39) > 1) {
    throw new Error(`FAIL: Expected ~222.39 km excluding inter-day jump, got ${byDayDist}`);
  }

  // Also works when stops are interleaved across days
  const interleavedStops: Place[] = [
    multiDayStops[0],
    multiDayStops[2],
    multiDayStops[1],
    multiDayStops[3],
  ];
  const interleavedDist = computeTotalDistanceByDayKm(interleavedStops);
  if (interleavedDist === null || Math.abs(interleavedDist - 222.39) > 1) {
    throw new Error(`FAIL: Expected ~222.39 km for interleaved multi-day stops, got ${interleavedDist}`);
  }

  console.log("✅ Passed: Route distances, durations, optimization, and Directions URLs behave correctly.");
}

async function testShareUtils() {
  console.log("🧪 Test: Shareable Itinerary Link Encode/Decode");
  const sample: Place[] = [
    {
      id: "kyoto-1",
      name: "伏見稲荷大社 Fushimi Inari",
      description: "Iconic vermilion torii gates.",
      whyMatch: "Early morning light.",
      emoji: "⛩️",
      address: "68 Fukakusa Yabunouchicho, Kyoto",
      latitude: 0,
      longitude: 0,
      geocodingStatus: "success",
      category: "temple",
    },
    {
      id: "kyoto-2",
      name: "Café Arabica",
      description: "",
      whyMatch: "",
      emoji: "☕",
      address: "Arashiyama, Kyoto",
      latitude: null,
      longitude: null,
      geocodingStatus: "error",
      category: "cafe",
      day: 2,
      timeSlot: "14:30",
    },
  ];

  const { hash, tooLong } = encodeItineraryToHash(sample, {
    name: "Kyoto 京都",
    latitude: 0,
    longitude: 0,
  });
  if (tooLong) {
    throw new Error("FAIL: Small itinerary should not exceed max share length.");
  }

  const decoded = decodeItineraryFromHash(hash);
  if (!decoded) {
    throw new Error("FAIL: Valid share hash failed to decode.");
  }
  if (
    decoded.places.length !== 2 ||
    decoded.places[0].name !== sample[0].name ||
    decoded.places[0].emoji !== "⛩️" ||
    decoded.places[0].latitude !== 0 ||
    decoded.places[0].longitude !== 0 ||
    decoded.places[0].geocodingStatus !== "success" ||
    decoded.places[1].latitude !== null ||
    decoded.places[1].geocodingStatus !== "loading" ||
    decoded.places[1].day !== 2 ||
    decoded.places[1].timeSlot !== "14:30" ||
    decoded.centerLocation?.name !== "Kyoto 京都" ||
    decoded.centerLocation?.latitude !== 0
  ) {
    throw new Error(`FAIL: Round-trip mismatch: ${JSON.stringify(decoded)}`);
  }

  const fullUrl = buildShareUrl(sample, null, "https://example.com/app");
  if (!fullUrl.url.startsWith("https://example.com/app#itinerary=")) {
    throw new Error(`FAIL: Unexpected share URL: ${fullUrl.url}`);
  }

  if (
    decodeItineraryFromHash("") !== null ||
    decodeItineraryFromHash("#other=abc") !== null ||
    decodeItineraryFromHash("#itinerary=!!!invalid!!!") !== null ||
    decodeItineraryFromHash("#itinerary=eyJ2IjoyLCJwIjpbXX0") !== null
  ) {
    throw new Error("FAIL: Invalid share hashes must return null.");
  }
  console.log("✅ Passed: Share links encode/decode cleanly and reject invalid hashes.");
}

async function runTests() {
  try {
    await testEmptyInput();
    await testFetchFailure();
    await testMalformedJson();
    await testApiErrorStatus();
    await testSuccessfulGeocoding();
    await testRouteUtils();
    await testShareUtils();

    console.log("=========================================");
    console.log("🎉 ALL GEOCODER TESTS PASSED! ✅");
    console.log("=========================================");
  } catch (error) {
    console.error("🚨 Geocoder Test failed:", error);
    process.exitCode = 1;
  } finally {
    global.fetch = originalFetch;
  }
}

runTests();
