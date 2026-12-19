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
const routes = ["games", "friends", "whack-a-mole"];
export default defineConfig({
  server: { fs: { allow: [resolve("."), resolve("../whack-a-mole")] } },
  plugins: [
    {
      name: "pages",
      apply: "build",
      closeBundle() {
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
          ...routes.map((r) => "/" + r + "/"),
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
});
