import { verifyBundle } from "./bundle.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cpSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import {
  validate,
  registry,
  active,
  hub,
  folder,
  inspect,
  git,
} from "./registry.mjs";
import { createSDK } from "../src/sdk.ts";

test("registry rejects route collisions, untrusted remotes and floating revisions", () => {
  const g = registry()[0];
  for (const patch of [
    { id: "callback" },
    { id: "../bad" },
    { repository: "other/whack-a-mole" },
    { path: "/friends/" },
    { version: "main" },
    { enabled: 1 },
    { maxPlayers: 0 },
    { name: "<img>" },
  ]) {
    assert.throws(() => validate([{ ...g, ...patch }]));
  }
  assert.throws(() => validate([g, g]));
  for (const game of active()) {
    if (game.bundle) {
      const dir = verifyBundle(game);
      for (const key of ["art.js", "game.js", "play.js", "style.css"])
        assert.ok(existsSync(join(dir, key)));
      assert.throws(() => verifyBundle({ ...game, version: "0".repeat(40) }));
      continue;
    }
    inspect(game, true);
    const source = readFileSync(join(folder(game.id), "art.js"), "utf8");
    for (const name of ["hero", "cover", "icon"])
      assert.match(source, new RegExp("export const " + name + "\\b"));
  }
});
test("scaffold is an independent local preview, never overwrites an existing repo", (t) => {
  const tmp = mkdtempSync(join(hub, ".local-workspace-"));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const root = join(tmp, "hub");
  mkdirSync(root);
  for (const f of ["scripts", "kit", "game-template", "games.json"])
    cpSync(join(hub, f), join(root, f), { recursive: true });
  const draft = join(tmp, "gear-test");
  const run = () =>
    execFileSync(
      process.execPath,
      ["scripts/workspace.mjs", "new", "gear-test", "Gear Test"],
      { cwd: root, stdio: "pipe", encoding: "utf8" },
    );
  assert.match(run(), /github.com\/new\?owner=devlop-arcade&name=gear-test/);
  assert.equal(join(git(draft, "rev-parse", "--show-toplevel")), draft);
  assert.equal(
    git(draft, "remote", "get-url", "origin"),
    "https://github.com/devlop-arcade/gear-test.git",
  );
  assert.ok(existsSync(join(draft, "kit/theme.css")));
  assert.ok(
    !readFileSync(join(root, "games.json"), "utf8").includes("gear-test"),
  );
  writeFileSync(join(draft, "game.js"), "local edits");
  assert.throws(run);
  assert.equal(readFileSync(join(draft, "game.js"), "utf8"), "local edits");
});
test("scores and achievements are isolated across games and profiles", () => {
  const store = new Map();
  const api = (id, user) =>
    createSDK(
      id,
      user,
      () => ({}),
      () => {},
      undefined,
      undefined,
      { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) },
    ).sdk;
  const a = api("mole", "user:1");
  assert.equal(a.scores.submit(12), 12);
  assert.equal(a.scores.submit(7), 12);
  assert.throws(() => a.scores.submit(-1));
  assert.ok(a.achievements.unlock("hit"));
  assert.equal(a.achievements.unlock("hit"), false);
  for (const b of [api("other", "user:1"), api("mole", "user:2")]) {
    assert.equal(b.scores.best(), 0);
    assert.equal(b.achievements.has("hit"), false);
  }
});
