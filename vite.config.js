import { verifyBundle } from "./scripts/bundle.mjs";
import { existsSync } from "node:fs";
import { defineConfig } from "vite";
import {
  mkdirSync,
  copyFileSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { active, inspect, folder } from "./scripts/registry.mjs";
export default defineConfig(({ command, isPreview }) => {
  const dev = command === "serve" && !isPreview;
  const games = active(dev);
  const source = (g) =>
    g.bundle && (!dev || !existsSync(folder(g.id)))
      ? verifyBundle(g)
      : folder(g.id);
  if (!isPreview)
    for (const game of games)
      if (source(game) === folder(game.id)) inspect(game, !dev);
  const routes = ["games", "friends", ...games.map((g) => g.id)];
  const imports = games.map(
    (g, i) =>
      `import * as art${i} from ${JSON.stringify(resolve(source(g), "art.js"))}`,
  );
  const entries = games.map(
    (g, i) =>
      `{...${JSON.stringify(g)},hero:art${i}.hero,cover:art${i}.cover,icon:art${i}.icon,load:()=>import(${JSON.stringify(resolve(source(g), "game.js"))})}`,
  );
  return {
    server: {
      fs: { allow: [resolve("."), ...games.map((g) => folder(g.id))] },
    },
    plugins: [
      {
        name: "arcade-catalog",
        resolveId(id) {
          if (id === "./kit/pixels.js") return resolve("kit/pixels.js");
          if (id === "virtual:games") return "\0virtual:games";
        },
        load(id) {
          if (id === "\0virtual:games")
            return (
              imports.join("\n") +
              "\nexport default [" +
              entries.join(",") +
              "]"
            );
        },
      },
      {
        name: "pages",
        apply: "build",
        writeBundle() {
          for (const route of [...routes, "callback"]) {
            mkdirSync("dist/" + route, { recursive: true });
            copyFileSync("dist/index.html", "dist/" + route + "/index.html");
          }
          const files = readdirSync("dist", { recursive: true }).filter(
            (p) =>
              statSync("dist/" + p).isFile() &&
              !p.endsWith(".html") &&
              p !== "sw.js",
          );
          const assets = [
            "/",
            "/games/",
            "/friends/",
            ...games.filter((g) => g.offline).map((g) => g.path),
            ...files.map((f) => "/" + f),
          ];
          const code = readFileSync("sw.js", "utf8").replace(
            "__ASSETS__",
            JSON.stringify(assets),
          );
          const hash = createHash("sha256")
            .update(code)
            .update(readFileSync("dist/index.html"));
          for (const f of files) hash.update(readFileSync("dist/" + f));
          writeFileSync(
            "dist/sw.js",
            code.replace("__VERSION__", hash.digest("hex").slice(0, 16)),
          );
        },
      },
    ],
  };
});
