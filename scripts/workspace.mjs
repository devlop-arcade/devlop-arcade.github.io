import { bundle, verifyBundle } from "./bundle.mjs";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
} from "node:fs";
import { join } from "node:path";
import {
  active,
  checkId,
  folder,
  git,
  hub,
  inspect,
  registry,
  validate,
} from "./registry.mjs";
const [command, id, title] = process.argv.slice(2);
const run = (cwd, cmd, ...args) =>
  execFileSync(cmd, args, { cwd, stdio: "inherit" });
const link = (id) =>
  "https://github.com/new?owner=devlop-arcade&name=" +
  id +
  "&visibility=private";
function save(games, local) {
  validate(games, local);
  const dest = join(hub, local ? ".local-games.json" : "games.json");
  const temp = dest + ".tmp-" + process.pid;
  writeFileSync(temp, JSON.stringify({ games }, null, 2) + "\n");
  renameSync(temp, dest);
}
if (command === "setup") {
  const ci = process.argv.includes("--ci");
  const githubToken = process.env.GAMES_READ_TOKEN;
  delete process.env.GAMES_READ_TOKEN;
  for (const g of active()) {
    const dir = folder(g.id);
    if (g.bundle) {
      verifyBundle(g);
      if (ci || !existsSync(dir)) {
        console.log(
          "Verified browser bundle for " +
            g.id +
            " at " +
            g.version +
            ". For source edits clone https://github.com/" +
            g.repository +
            " beside the hub.",
        );
        continue;
      }
    }
    if (!existsSync(dir)) {
      const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
      if (githubToken)
        Object.assign(env, {
          GIT_CONFIG_COUNT: "1",
          GIT_CONFIG_KEY_0: "http.https://github.com/.extraHeader",
          GIT_CONFIG_VALUE_0:
            "Authorization: Basic " +
            Buffer.from("x-access-token:" + githubToken).toString("base64"),
        });
      execFileSync(
        "git",
        [
          "clone",
          "--no-checkout",
          "https://github.com/" + g.repository + ".git",
          dir,
        ],
        { cwd: hub, env, stdio: "inherit" },
      );
      run(dir, "git", "checkout", "--detach", g.version);
      console.log(
        g.id +
          " is detached at the release pin. Create a branch before editing.",
      );
    }
    inspect(g, ci);
    if (!ci) {
      if (
        git(dir, "rev-parse", "HEAD") !== g.version ||
        git(dir, "status", "--porcelain")
      )
        console.warn(
          "Keeping local work for " +
            g.id +
            " unchanged. Release pin: " +
            g.version,
        );
      if (
        existsSync(join(dir, "package-lock.json")) &&
        !existsSync(join(dir, "node_modules"))
      )
        run(dir, "npm", "ci", "--ignore-scripts");
    }
  }
  for (const location of ["", "sender", "spacetimedb"])
    run(join(hub, location), "npm", "ci");
} else if (command === "new") {
  checkId(id);
  const games = registry(),
    drafts = registry(true);
  const game = {
    id,
    name: title || id,
    description: "Try a quick round.",
    repository: "devlop-arcade/" + id,
    path: "/" + id + "/",
    version: null,
    maxPlayers: 2,
    maxScore: 1000000,
    offline: false,
    enabled: true,
  };
  validate([...games, ...drafts, game], true);
  const dir = folder(id);
  mkdirSync(dir);
  for (const file of [
    "game.js",
    "art.js",
    "style.css",
    "index.html",
    "package.json",
    "package-lock.json",
    "README.md",
    "AGENTS.md",
    ".gitignore",
  ]) {
    const text = readFileSync(join(hub, "game-template", file), "utf8");
    writeFileSync(
      join(dir, file),
      text.replaceAll("game-template", () => id),
    );
  }
  cpSync(join(hub, "kit"), join(dir, "kit"), { recursive: true });
  run(dir, "git", "init", "-b", "main");
  run(
    dir,
    "git",
    "remote",
    "add",
    "origin",
    "https://github.com/" + game.repository + ".git",
  );
  for (const key of ["user.name", "user.email"]) {
    let value;
    try {
      value = git(hub, "config", "--get", key);
    } catch {
      continue;
    }
    if (key === "user.email" && !value.endsWith("@users.noreply.github.com"))
      continue;
    run(dir, "git", "config", key, value);
  }
  save([...drafts, game], true);
  console.log(
    "Local repo: " +
      dir +
      "\nRestart npm run dev to preview " +
      game.path +
      "\nCreate an empty repo when ready: " +
      link(id),
  );
} else if (command === "sync") {
  checkId(id);
  const game = active(true).find((g) => g.id === id);
  if (!game) throw Error("Unknown game");
  inspect(game, false);
  const dir = folder(id);
  if (git(dir, "status", "--porcelain", "--", "kit"))
    throw Error("Preserve your local kit edits first");
  cpSync(join(hub, "kit"), join(dir, "kit"), { recursive: true });
} else if (command === "pin") {
  checkId(id);
  const games = registry(),
    drafts = registry(true);
  const game = [...games, ...drafts].find((g) => g.id === id);
  if (!game) throw Error("Unknown game");
  inspect(game, false);
  const dir = folder(id);
  if (git(dir, "status", "--porcelain"))
    throw Error("Commit your game edits before pinning");
  const sha = git(dir, "rev-parse", "HEAD");
  if (
    !git(dir, "ls-remote", "origin", "refs/heads/*")
      .split("\n")
      .some((line) => line.startsWith(sha + "\t"))
  )
    throw Error(
      "Push this commit to a branch first. If the repo is missing: " + link(id),
    );
  if (!games.includes(game)) games.push(game);
  game.version = sha;
  if (game.bundle || process.argv.includes("--bundle"))
    game.bundle = await bundle(game);
  save(games, false);
  if (drafts.includes(game))
    save(
      drafts.filter((g) => g !== game),
      true,
    );
  console.log("Review games.json and run npm run verify");
} else throw Error("Use setup, new, or pin");
