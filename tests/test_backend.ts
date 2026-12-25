/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from "node:assert/strict";
import http from "node:http";
import {
  app,
  resetServerStateForTesting,
  setGeminiClientForTesting,
} from "../src/server/server";

interface HttpResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

function requestJson(
  baseUrl: string,
  method: string,
  path: string,
  rawBody?: string,
): Promise<HttpResponse> {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method,
        headers:
          rawBody !== undefined
            ? {
                "Content-Type": "application/json",
                "Content-Length": Buffer.byteLength(rawBody),
              }
            : undefined,
      },
      (res) => {
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: data,
          });
        });
      },
    );
    req.on("error", reject);
    if (rawBody !== undefined) {
      req.write(rawBody);
    }
    req.end();
  });
}

function parseJsonBody(res: HttpResponse): Record<string, unknown> {
  const parsed: unknown = JSON.parse(res.body);
  assert.equal(typeof parsed, "object", "Response body should be a JSON object");
  assert.notEqual(parsed, null, "Response body should not be null");
  return parsed as Record<string, unknown>;
}

const VALID_GEMINI_PAYLOAD = {
  mode: "append",
  resolvedLocation: {
    name: "Kyoto, Japan",
    latitude: 35.0116,
    longitude: 135.7681,
  },
  aiResponseText: "Here is a cozy tea shop in Kyoto.",
  spots: [
    {
      name: "Ippodo Tea",
      description: "Historic tea house.",
      whyMatch: "Calm atmosphere and great matcha.",
      emoji: "🍵",
      address: "Teramachi-dori Nijo, Nakagyo Ward, Kyoto, Japan",
      category: "cafe",
    },
  ],
};

async function main(): Promise<void> {
  console.log("=========================================");
  console.log("Running Map Genie Backend Integration Tests (Mocked)...");
  console.log("=========================================");

  const originalFetch = globalThis.fetch;
  const originalContact = process.env.NOMINATIM_CONTACT;
  process.env.NOMINATIM_CONTACT = "qa@example.test";

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address === "object", "Expected ephemeral TCP address");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    resetServerStateForTesting();

    // 1. Health endpoint
    const healthRes = await requestJson(baseUrl, "GET", "/api/health");
    assert.equal(healthRes.status, 200);
    assert.equal(parseJsonBody(healthRes).status, "healthy");
    console.log("PASS: GET /api/health returns 200 healthy");

    // 2. Unknown /api route -> JSON 404
    const notFoundRes = await requestJson(baseUrl, "GET", "/api/does-not-exist");
    assert.equal(notFoundRes.status, 404);
    assert.equal(typeof parseJsonBody(notFoundRes).error, "string");
    console.log("PASS: Unknown /api route returns JSON 404");

    // 3. Malformed JSON -> JSON 400
    const badJsonRes = await requestJson(baseUrl, "POST", "/api/chat", "{bad json");
    assert.equal(badJsonRes.status, 400);
    assert.equal(typeof parseJsonBody(badJsonRes).error, "string");
    console.log("PASS: Malformed JSON returns JSON 400");

    // 4. /api/chat validation: history as string -> 400
    const badHistoryRes = await requestJson(
      baseUrl,
      "POST",
      "/api/chat",
      JSON.stringify({ message: "Cafes in Paris", history: "not-an-array" }),
    );
    assert.equal(badHistoryRes.status, 400);
    assert.equal(typeof parseJsonBody(badHistoryRes).error, "string");
    console.log("PASS: Non-array history rejected with 400");

    // 5. /api/chat validation: empty message & invalid coordinates -> 400
    const emptyMsgRes = await requestJson(
      baseUrl,
      "POST",
      "/api/chat",
      JSON.stringify({ message: "   ", history: [] }),
    );
    assert.equal(emptyMsgRes.status, 400);

    const badCoordsRes = await requestJson(
      baseUrl,
      "POST",
      "/api/chat",
      JSON.stringify({
        message: "Cafes",
        history: [],
        currentLocation: { name: "Invalid", latitude: 120, longitude: 0 },
      }),
    );
    assert.equal(badCoordsRes.status, 400);
    console.log("PASS: Empty message and out-of-range coordinates rejected with 400");

    // 6. /api/chat mocked Gemini valid response
    setGeminiClientForTesting({
      models: {
        generateContent: async () => ({
          text: JSON.stringify(VALID_GEMINI_PAYLOAD),
        }),
      },
    });
    const chatOkRes = await requestJson(
      baseUrl,
      "POST",
      "/api/chat",
      JSON.stringify({
        message: "Also add a tea shop nearby",
        history: [],
        currentLocation: { name: "Kyoto, Japan", latitude: 35.0116, longitude: 135.7681 },
      }),
    );
    assert.equal(chatOkRes.status, 200);
    const chatOkJson = parseJsonBody(chatOkRes);
    assert.equal(chatOkJson.mode, "append");
    assert.ok(Array.isArray(chatOkJson.spots) && chatOkJson.spots.length === 1);
    console.log("PASS: /api/chat returns validated Gemini JSON including mode");

    // 7. /api/chat mocked Gemini invalid schema (missing mode) -> 502
    setGeminiClientForTesting({
      models: {
        generateContent: async () => ({
          text: JSON.stringify({
            resolvedLocation: VALID_GEMINI_PAYLOAD.resolvedLocation,
            aiResponseText: "Missing mode",
            spots: VALID_GEMINI_PAYLOAD.spots,
          }),
        }),
      },
    });
    const badSchemaRes = await requestJson(
      baseUrl,
      "POST",
      "/api/chat",
      JSON.stringify({ message: "Cafes in Tokyo", history: [] }),
    );
    assert.equal(badSchemaRes.status, 502);
    console.log("PASS: /api/chat rejects invalid Gemini response shape with 502");

    // 8. /api/chat rate limit: 11th request from same IP -> 429
    resetServerStateForTesting();
    setGeminiClientForTesting({
      models: {
        generateContent: async () => ({
          text: JSON.stringify({ ...VALID_GEMINI_PAYLOAD, mode: "replace" }),
        }),
      },
    });
    for (let i = 0; i < 10; i++) {
      const ok = await requestJson(
        baseUrl,
        "POST",
        "/api/chat",
        JSON.stringify({ message: `Query ${i + 1}`, history: [] }),
      );
      assert.equal(ok.status, 200, `Request ${i + 1} should succeed`);
    }
    const eleventh = await requestJson(
      baseUrl,
      "POST",
      "/api/chat",
      JSON.stringify({ message: "Query 11", history: [] }),
    );
    assert.equal(eleventh.status, 429);
    assert.ok(eleventh.headers["retry-after"], "429 response should include Retry-After header");
    console.log("PASS: /api/chat enforces 10 req/min rate limit (11th returns 429)");

    // 9. /api/geocode empty query -> 400
    const emptyGeoRes = await requestJson(baseUrl, "GET", "/api/geocode?q=");
    assert.equal(emptyGeoRes.status, 400);
    console.log("PASS: GET /api/geocode?q= rejects empty query with 400");

    // 10. /api/geocode mocked Nominatim queue spacing, (0,0) valid, User-Agent, cache, 404, 502
    const callTimestamps: number[] = [];
    const userAgents: string[] = [];
    globalThis.fetch = async (input, init) => {
      const url = String(input);
      if (!url.includes("nominatim.openstreetmap.org")) {
        throw new Error(`Unexpected fetch URL in test: ${url}`);
      }
      callTimestamps.push(Date.now());
      const headers = new Headers(init?.headers);
      userAgents.push(headers.get("user-agent") ?? "");

      if (url.includes("MissingPlace")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes("UpstreamError")) {
        return new Response("error", { status: 500 });
      }
      return new Response(JSON.stringify([{ lat: "0", lon: "0" }]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const [geo1, geo2] = await Promise.all([
      requestJson(baseUrl, "GET", "/api/geocode?q=ZeroPointOne"),
      requestJson(baseUrl, "GET", "/api/geocode?q=ZeroPointTwo"),
    ]);
    assert.equal(geo1.status, 200);
    assert.equal(geo2.status, 200);
    assert.deepEqual(parseJsonBody(geo1), { latitude: 0, longitude: 0 });
    assert.deepEqual(parseJsonBody(geo2), { latitude: 0, longitude: 0 });
    assert.equal(callTimestamps.length, 2);
    const deltaMs = callTimestamps[1] - callTimestamps[0];
    assert.ok(deltaMs >= 980, `Expected >= 1000ms queue spacing (got ${deltaMs}ms)`);
    assert.ok(
      userAgents.every((ua) => ua.includes("qa@example.test")),
      "User-Agent should read NOMINATIM_CONTACT",
    );

    // Cached repeat skips upstream fetch
    const geoCached = await requestJson(baseUrl, "GET", "/api/geocode?q=ZeroPointOne");
    assert.equal(geoCached.status, 200);
    assert.equal(callTimestamps.length, 2);

    const geoMissing = await requestJson(baseUrl, "GET", "/api/geocode?q=MissingPlace");
    assert.equal(geoMissing.status, 404);

    const geoError = await requestJson(baseUrl, "GET", "/api/geocode?q=UpstreamError");
    assert.equal(geoError.status, 502);
    console.log(
      `PASS: /api/geocode queue spacing (${deltaMs}ms), (0,0), User-Agent, cache, 404, and 502`,
    );

    console.log("=========================================");
    console.log("ALL BACKEND TESTS PASSED!");
    console.log("=========================================");
  } finally {
    setGeminiClientForTesting(null);
    globalThis.fetch = originalFetch;
    if (originalContact === undefined) {
      delete process.env.NOMINATIM_CONTACT;
    } else {
      process.env.NOMINATIM_CONTACT = originalContact;
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

main().catch((err) => {
  console.error("Backend test suite failed:", err);
  process.exit(1);
});
