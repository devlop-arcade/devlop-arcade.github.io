import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { generateVAPIDKeys } from "web-push";
import type { DbConnection } from "../src/bindings";
import assert from "node:assert/strict";
export async function checkSender(
  a: DbConnection,
  uri: string,
  database: string,
  token: string,
) {
  const keys = generateVAPIDKeys();
  const endpoint = "https://web.push.apple.com/fixture";
  await a.reducers.device({
    enabled: true,
    endpoint,
    auth: randomBytes(16).toString("base64url"),
    p256Dh: generateVAPIDKeys().publicKey,
  });
  await a.reducers.testPush({});
  const child = spawn(
    process.execPath,
    ["--import", "./tests/provider.mjs", "--import", "tsx", "sender/index.ts"],
    {
      env: {
        ...process.env,
        DB_NAME: database,
        DB_URI: uri,
        WORKER_TOKEN: token,
        VAPID_CONTACT: "mailto:test@example.com",
        VAPID_PUBLIC_KEY: keys.publicKey,
        VAPID_PRIVATE_KEY: keys.privateKey,
      },
    },
  );
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));
  try {
    for (let n = 0; n < 60 && !output.includes("Test failed 410"); n++)
      await new Promise((r) => setTimeout(r, 100));
    assert.match(output, /Encrypted fixture verified/);
    assert.match(output, /Test failed 410/);
    await new Promise((r) => setTimeout(r, 300));
    await assert.rejects(a.reducers.testPush({}), /Enable notifications/);
    console.log("Encrypted sender and simulated 410 cleanup passed");
  } finally {
    child.kill();
  }
}
