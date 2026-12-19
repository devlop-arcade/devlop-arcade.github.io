import { readFileSync, existsSync, realpathSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
export const hub = fileURLToPath(new URL("../", import.meta.url));
export const folder = (id) => resolve(hub, "..", id);
export const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
export function checkId(id) {
  if (
    typeof id !== "string" ||
    id.length > 48 ||
    !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id) ||
    [
      "assets",
      "callback",
      "games",
      "friends",
      "game-template",
      "dist",
      "public",
      "src",
    ].includes(id)
  )
    throw Error("Expected a unique lower-case game slug");
}
export function validate(entries, local = false) {
  if (!Array.isArray(entries)) throw Error("Expected a games array");
  const ids = new Set();
  for (const g of entries) {
    checkId(g.id);
    if (
      ids.has(g.id) ||
      g.path !== "/" + g.id + "/" ||
      g.repository !== "devlop-arcade/" + g.id
    )
      throw Error("Duplicate or mismatched game: " + g.id);
    ids.add(g.id);
    if (
      !(local && g.version === null) &&
      !(typeof g.version === "string" && /^[a-f0-9]{40}$/.test(g.version))
    )
      throw Error("Use a full commit SHA for " + g.id);
    if (
      g.bundle !== undefined &&
      (!g.version ||
        typeof g.bundle !== "string" ||
        !/^[0-9a-f]{64}$/.test(g.bundle))
    )
      throw Error("Invalid browser bundle hash");
    for (const key of ["name", "description"])
      if (
        typeof g[key] !== "string" ||
        !g[key].trim() ||
        /[<>&]/.test(g[key]) ||
        g[key].length > 120
      )
        throw Error("Invalid " + key + " for " + g.id);
    if (!Number.isInteger(g.maxPlayers) || g.maxPlayers < 1 || g.maxPlayers > 8)
      throw Error("Invalid player limit");
    if (
      !Number.isSafeInteger(g.maxScore) ||
      g.maxScore < 1 ||
      g.maxScore > 4294967295
    )
      throw Error("Invalid score limit");
    if (typeof g.offline !== "boolean" || typeof g.enabled !== "boolean")
      throw Error("Invalid status for " + g.id);
  }
  return entries;
}
export function registry(local = false) {
  const filename = resolve(hub, local ? ".local-games.json" : "games.json");
  if (local && !existsSync(filename)) return [];
  return validate(JSON.parse(readFileSync(filename, "utf8")).games, local);
}
export function active(dev = false) {
  const all = validate(
    [...registry(), ...(dev ? registry(true) : [])],
    dev,
  ).filter((g) => g.enabled);
  if (!all.length) throw Error("Enable at least one game");
  return all;
}
export function inspect(game, strict) {
  const dir = folder(game.id);
  if (!existsSync(dir))
    throw Error("Missing " + game.id + ". Run npm run setup.");
  const root = git(dir, "rev-parse", "--show-toplevel");
  const remote = git(dir, "remote", "get-url", "origin");
  if (
    realpathSync(dir) !== dir ||
    realpathSync(root) !== dir ||
    ![
      `https://github.com/${game.repository}`,
      `git@github.com:${game.repository}`,
    ].includes(remote.replace(/\.git$/, ""))
  )
    throw Error("Unexpected checkout at " + dir);
  if (
    strict &&
    (git(dir, "rev-parse", "HEAD") !== game.version ||
      git(dir, "status", "--porcelain"))
  )
    throw Error(
      "Release requires a clean " +
        game.id +
        " at " +
        game.version +
        ". Use a clean workspace or npm run dev for edits.",
    );
  for (const file of ["art.js", "game.js"])
    if (!existsSync(resolve(dir, file)))
      throw Error("Missing " + game.id + "/" + file);
}
