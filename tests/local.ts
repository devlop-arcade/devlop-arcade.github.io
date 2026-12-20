import { sharedWorld } from "./ember";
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
copyFileSync("spacetimedb/src/ember.ts", path + "/src/ember.ts");
copyFileSync("spacetimedb/src/smack.js", path + "/src/smack.js");
const production = readFileSync("spacetimedb/src/index.ts", "utf8").replace(
  "../../games.json",
  "../games.json",
);
const catalog = JSON.parse(readFileSync("games.json", "utf8"));
catalog.games.push({
  id: "multiplayer-test",
  maxPlayers: 2,
  maxScore: 50,
  enabled: true,
});
writeFileSync(path + "/games.json", JSON.stringify(catalog));
writeFileSync(
  path + "/src/index.ts",
  // Keep the production permission, ticket expiry and session checks. Only
  // the expected issuer and audience are different on the loopback server.
  production.replace("https://auth.spacetimedb.com/oidc", "localhost"),
);
writeFileSync(
  path + "/src/config.ts",
  `export const clientId='spacetimedb',worker='${sender.identity}'`,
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
          .subscribe([
            tables.roster,
            tables.outbox,
            tables.myProfiles,
            tables.myProgress,
            tables.leaderboard,
            tables.activity,
            tables.frames,
            tables.fruitRooms,
            tables.smackRooms,
            tables.smackVideo,
            tables.myHeroes,
            tables.explorers,
            tables.realmState,
          ]),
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

await a.reducers.addProfile({ name: "Avery" });
await a.reducers.addProfile({ name: "Cam" });
await assert.rejects(a.reducers.addProfile({ name: " cam " }));
await wait(() => a.db.myProfiles.count() === 3n);
const children = [...a.db.myProfiles.iter()].filter((p) => p.slot);
const avery = children.find((p) => p.name === "Avery")!.slot;
const cam = children.find((p) => p.name === "Cam")!.slot;
assert.equal(b.db.myProfiles.count(), 1n);
const play = { game: "whack-a-mole", slot: avery };
await assert.rejects(b.reducers.playAs(play));
await assert.rejects(b.reducers.renameProfile({ slot: avery, name: "Other" }));
await a2.reducers.playAs(play);
await wait(() =>
  list(b).some((p) => p.name === "Avery" && p.game === play.game),
);
assert.equal(list(b).length, 3);
assert.ok(!list(b).some((p) => p.name === "Cam"));
const round = { ...play, points: 28, badge: "streak" };
await assert.rejects(b.reducers.recordProgress(round));
await assert.rejects(a2.reducers.recordProgress({ ...round, points: 99999 }));
await assert.rejects(a2.reducers.recordProgress({ ...round, slot: cam }));
await a2.reducers.recordProgress(round);
await a2.reducers.recordProgress({ ...round, points: 2 });
assert.equal(b.db.myProgress.count(), 0n);
await wait(() => w.db.leaderboard.count() === 1n);
assert.deepEqual(
  [...w.db.leaderboard.iter()].map((x) => [x.name, x.score]),
  [["Avery", 28]],
);
await a2.reducers.playAs({ ...play, slot: cam });
await a2.reducers.recordProgress({ ...round, slot: cam, points: 32 });
await wait(() =>
  [...b.db.leaderboard.iter()].some((x) => x.name === "Cam" && x.rank === 1),
);
assert.equal([...a2.db.myProgress.iter()].length, 2);
await a2.reducers.playAs(play);
await a2.reducers.playAs({ ...play, slot: 0 });
console.log("Family isolation, personal bests and public rankings passed");
await a2.reducers.sendFrame({ slot: 0, values: [4, 18, 5] });
await wait(() => w.db.frames.count() === 1n);
const single = [...w.db.frames.iter()][0].room;
await assert.rejects(w.reducers.sendFrame({ slot: 0, values: [1] }));
await assert.rejects(b.reducers.joinMatch({ slot: 0, room: single }));
const mp = { game: "multiplayer-test", slot: 0 };
await a2.reducers.playAs(mp);
await b.reducers.playAs(mp);
await wait(() =>
  [...w.db.activity.iter()].some(
    (p) => p.name === "Alice" && p.game === mp.game,
  ),
);
const room = [...w.db.activity.iter()].find(
  (p) => p.name === "Alice" && p.game === mp.game,
)!.room;
await b.reducers.joinMatch({ slot: 0, room });
await a2.reducers.sendFrame({ slot: 0, values: [42] });
await b.reducers.sendFrame({ slot: 0, values: [12] });
await wait(
  () => [...w.db.frames.iter()].filter((p) => p.room === room).length === 2,
);
await a.reducers.playAs({ ...mp, slot: cam });
await assert.rejects(a.reducers.joinMatch({ slot: cam, room }));
await a2.reducers.playAs({ ...play, slot: 0 });
await wait(() => w.db.frames.count() === 0n);
await a.reducers.playAs({ slot: 0, game: "" });
await b.reducers.playAs({ slot: 0, game: "" });
console.log("Public watch, authenticated join, full room and teardown passed");
{
  // Fill an eight-seat board with independent authenticated connections.
  const play = { game: "fruit-wars", slot: 0 };
  await a.reducers.playAs(play);
  const extra = await Promise.all(
    Array.from({ length: 8 }, async (_, i) => {
      const client = await connect((await identity()).token);
      await client.reducers.heartbeat({ game: "" });
      await client.reducers.setName({ name: "Guest " + i });
      await client.reducers.playAs(play);
      return client;
    }),
  );
  const room = [...a.db.activity.iter()].find(
    (p) => p.name === "Alice" && p.game === play.game,
  )!.room;
  const join = { room, slot: 0 };
  await assert.rejects(extra[0].reducers.joinMatch(join), /Match full/);
  await a.reducers.sendFrame({ slot: 0, values: [0x465732, 8] });
  await wait(() => w.db.fruitRooms.room.find(room)?.capacity === 8);
  for (const c of extra.slice(0, 7)) await c.reducers.joinMatch(join);
  await assert.rejects(extra[7].reducers.joinMatch(join), /Match full/);
  await extra[1].reducers.sendFrame({ slot: 0, values: [0x465732, 1] });
  assert.equal(extra[1].db.fruitRooms.room.find(room)?.capacity, 8);
  await extra[0].reducers.playAs({ slot: 0, game: "" });
  await extra[7].reducers.joinMatch(join);
  await a.reducers.playAs({ slot: 0, game: "" });
  await wait(() => w.db.fruitRooms.count() === 0n);
  for (const c of extra) c.disconnect();
  console.log(
    "Eight Fruit Wars seats, guest frame isolation, overflow and cleanup passed",
  );
}
{
  const game = "smack-town";
  await a.reducers.playAs({ game, slot: avery });
  await b.reducers.playAs({ game, slot: 0 });
  const act = (c: DbConnection, op: string, body = {}) =>
    c.reducers.smack({
      slot: c === a ? avery : 0,
      op,
      body: JSON.stringify(body),
    });
  await assert.rejects(
    a.reducers.recordProgress({ slot: avery, game, points: 999, badge: "" }),
  );
  await assert.rejects(act(a, "kill", { id: "Bob" }));
  await act(a, "enter", { name: "Spoof" });
  const room = [...a.db.smackRooms.iter()][0].room;
  await b.reducers.joinMatch({ room, slot: 0 });
  await act(b, "enter");
  await assert.rejects(act(b, "start"));
  await act(a, "vote", { map: "flatlands" });
  await act(a, "ready", { ready: true });
  await act(b, "ready", { ready: true });
  await act(a, "start");
  // Use the normal input path. Cross the flat stage, hit the other
  // fighter, and have them continue moving beyond the edge.
  for (let seq = 1; seq < 170; seq++) {
    const [one, two] = JSON.parse(a.db.smackVideo.room.find(room)!.frame).f;
    if (two[7] < 4) break;
    const gap = two[1] - one[1];
    await act(a, "input", {
      round: 1,
      seq,
      inp: {
        mx: gap > 82 && one[1] < 380 ? 1 : 0,
        my: 0,
        atk: gap < 140 ? { dx: 1, dy: 0, kind: "swipe" } : null,
      },
    });
    if (two[32])
      await act(b, "input", { round: 1, seq, inp: { mx: 1, drop: true } });
    await new Promise((r) => setTimeout(r, 35));
  }
  await wait(() =>
    [...w.db.leaderboard.iter()].some(
      (p) => p.game === game && p.name === "Avery" && p.score === 1,
    ),
  );
  await act(a, "leave");
  await a.reducers.playAs({ game: "", slot: 0 });
  await b.reducers.playAs({ game: "", slot: 0 });
  assert.equal(
    [...a.db.myProgress.iter()].find((p) => p.game === game && p.slot === avery)
      ?.best,
    1,
  );
  assert.equal(a.db.smackRooms.count(), 0n);
  console.log(
    "SmackTown server combat, family lifetime kill, forged result rejection and teardown passed",
  );
}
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
await sharedWorld(
  connect,
  (await identity()).token,
  (await identity()).token,
  w,
  wait,
);
w.disconnect();
// Run alongside the idle-connection test. This is the real SDK exchange
// and actual elapsed time, crossing the 60s ticket and 75s presence limits.
const sustained = (async () => {
  const live = await connect((await identity()).token);
  const enter = { game: "emberdeep", slot: 0 };
  try {
    await live.reducers.playAs(enter);
    for (let i = 0; i < 4; i++) {
      await new Promise((resolve) => setTimeout(resolve, 25000));
      await live.reducers.playAs(enter);
    }
    console.log("Authenticated socket stayed active past 100 seconds");
  } finally {
    live.disconnect();
  }
})();
const expiry = (async () => {
  for (let i = 0; i < 96; i++) {
    if (list(b).length === 0) {
      await assert.rejects(
        b.reducers.playAs({ game: "", slot: 0 }),
        /Reconnect to continue/,
      );
      b.disconnect();
      console.log(
        "Inactive connection expired and stale ticket could not restart it",
      );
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
  (await identity()).token,
);
import { checkSender } from "../sender/check";

await Promise.all([expiry, sustained]);
