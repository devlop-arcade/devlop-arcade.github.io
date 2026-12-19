import { test } from "node:test";
import assert from "node:assert/strict";
import { generateVAPIDKeys } from "web-push";
import { randomBytes } from "node:crypto";
import worker from "./worker.mjs";
const keys = generateVAPIDKeys();
const env = {
  WORKER_TOKEN: "fixture",
  VAPID_PUBLIC_KEY: keys.publicKey,
  VAPID_PRIVATE_KEY: keys.privateKey,
};
const endpoint = "https://web.push.apple.com/example";
const device = [
  1,
  endpoint,
  randomBytes(16).toString("base64url"),
  generateVAPIDKeys().publicKey,
];
for (const status of [201, 410, 503])
  test("scheduled push " + status, async (t) => {
    const calls = [];
    t.mock.method(globalThis, "fetch", async (url, request) => {
      calls.push(url);
      if (url === endpoint) {
        assert.match(request.headers.authorization, /^vapid /);
        assert.equal(request.headers["content-encoding"], "aes128gcm");
        assert.equal(request.body.length, 4096);
        assert.equal(request.redirect, "error");
        return new Response(null, { status });
      }
      assert.equal(request.headers.Authorization, "Bearer fixture");
      if (url.endsWith("/sql")) return Response.json([{ rows: [device] }]);
      assert.ok(url.endsWith("/call/finish"));
      assert.deepEqual(JSON.parse(request.body), [1, status === 410]);
      return new Response(null);
    });
    await worker.scheduled({}, env);
    assert.equal(calls.length, status === 503 ? 2 : 3);
  });
