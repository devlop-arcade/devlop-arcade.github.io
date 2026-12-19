let database = "arcade-test-" + Date.now();
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { DbConnection, tables } from "../src/bindings/index";
import assert from "node:assert/strict";
const uri = "http://127.0.0.1:" + (process.env.TEST_DB_PORT || "3000");
const identity = async () =>
  (await (await fetch(uri + "/v1/identity", { method: "POST" })).json()) as {
    identity: string;
    token: string;
  };
const [alice, bob, sender] = await Promise.all([
  identity(),
  identity(),
  identity(),
]);
const path = ".local-db";
mkdirSync(path + "/src", { recursive: true });
for (const f of ["package.json", "tsconfig.json"])
  copyFileSync("spacetimedb/" + f, path + "/" + f);
const production = readFileSync("spacetimedb/src/index.ts", "utf8");
writeFileSync(
  path + "/src/index.ts",
  production.replace(
    /if\s*\(\s*!ctx.connectionId[^]*?throw new SenderError\(['"]Sign in again['"]\)/,
    "if(!ctx.connectionId || jwt?.issuer!=='localhost')throw new SenderError('Local only')",
  ),
);
writeFileSync(
  path + "/src/config.ts",
  `export const clientId='local',worker='${sender.identity}'`,
);
execFileSync(
  "spacetime",
  ["publish", database, "--server", uri, "--anonymous", "-p", path, "-y"],
  { stdio: "inherit", env: { ...process.env, ARCADE_OWNER: alice.identity } },
);
const connect = (token: string) =>
  new Promise<DbConnection>((resolve, reject) => {
    DbConnection.builder()
      .withUri(uri)
      .withDatabaseName(database)
      .withToken(token)
      .onConnectError((_, e) => reject(e))
      .onConnect((c) =>
        c
          .subscriptionBuilder()
          .onApplied(() => resolve(c))
          .onError((e) => reject(e))
          .subscribe([tables.roster, tables.outbox]),
      )
      .build();
  });
const testDatabase = database;
database += "-locked";
execFileSync(
  "spacetime",
  [
    "publish",
    database,
    "--server",
    uri,
    "--anonymous",
    "-p",
    "spacetimedb",
    "-y",
  ],
  { stdio: "inherit" },
);
const guest = await connect(bob.token);
await assert.rejects(guest.reducers.heartbeat({ game: "" }), /Sign in again/);
await assert.rejects(guest.reducers.setName({ name: "Bob" }), /Sign in again/);
guest.disconnect();
database = testDatabase;
console.log("Production guard rejected local guest");
const [a, a2, b, w] = await Promise.all(
  [alice, alice, bob, sender].map((i) => connect(i.token)),
);
const wait = async (check: () => boolean) => {
  for (let i = 0; i < 80; i++) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw Error("Timed out");
};
const list = (c: DbConnection) => [...c.db.roster.iter()];
await a.reducers.heartbeat({ game: "" });
await a.reducers.setName({ name: "Alice" });
await a2.reducers.heartbeat({ game: "whack-a-mole" });
await b.reducers.heartbeat({ game: "" });
await b.reducers.setName({ name: "Bob" });
await wait(
  () =>
    list(b).some((p) => p.name === "Alice" && !!p.game) && list(a).length === 2,
);
assert.equal(list(w).length, 0);
assert.equal(
  list(b).some((p) => p.canTest),
  false,
);
await assert.rejects(b.reducers.testPush({}));
await assert.rejects(b.reducers.finish({ job: 1n, expired: false }));
const sub = {
  endpoint: "https://web.push.apple.com/fixture",
  auth: "a".repeat(22),
  p256Dh: "b".repeat(87),
  enabled: true,
};
await a.reducers.device(sub);
await assert.rejects(b.reducers.device({ ...sub, enabled: false }));
await a.reducers.testPush({});
await wait(() => [...w.db.outbox.iter()].length === 1);
assert.equal([...b.db.outbox.iter()].length, 0);
await a.reducers.device({ ...sub, enabled: false });
await wait(() => [...w.db.outbox.iter()].length === 0);
await checkSender(a, uri, database, sender.token);
a2.disconnect();
await wait(() => list(b).some((p) => p.name === "Alice" && !p.game));
a.disconnect();
await wait(() => list(b).length === 1);
w.disconnect();
const expiry = (async () => {
  for (let i = 0; i < 96; i++) {
    if (list(b).length === 0) {
      b.disconnect();
      console.log("Inactive connection expired");
      return;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  b.disconnect();
  throw Error("Presence did not expire");
})();
console.log("Presence, authorization, private queue and unsubscribe passed");
import { browserCheck } from "./browser";
await browserCheck(
  database,
  (await identity()).token,
  (await identity()).token,
);
import { checkSender } from "../sender/check";

await expiry;
