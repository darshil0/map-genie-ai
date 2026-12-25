/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { geocodeAddress } from "../src/utils/geocoder";
import {
  buildGoogleMapsDirectionsUrl,
  computeLegDistancesKm,
  computeTotalDistanceKm,
} from "../src/utils/route";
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
  console.log("✅ Passed: Route distances and Directions URLs behave correctly.");
}

async function runTests() {
  try {
    await testEmptyInput();
    await testFetchFailure();
    await testMalformedJson();
    await testApiErrorStatus();
    await testSuccessfulGeocoding();
    await testRouteUtils();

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
