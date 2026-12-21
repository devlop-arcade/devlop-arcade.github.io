import { createHash } from "node:crypto";
import {
  statSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { join } from "node:path";
import { folder, hub } from "./registry.mjs";

export function bundleDir(game) {
  return join(hub, "bundles", game.id);
}
export function digest(game) {
  const hash = createHash("sha256").update(game.id).update(game.version);
  const dir = bundleDir(game);
  for (const file of readdirSync(dir, { recursive: true })
    .map((file) => file.replaceAll("\\", "/"))
    .sort()) {
    if (statSync(join(dir, file)).isDirectory()) continue;
    const asset =
      game.id === "smack-town" &&
      /^arena\/[a-zA-Z0-9_ \-\/]+\.(webp|m4a|mp3|ttf|css|js|html|txt)$/.test(
        file,
      );
    if (!asset && !/^[a-zA-Z0-9_-]+\.(css|js)$/.test(file))
      throw Error("Only browser modules and CSS are accepted");
    hash.update(file).update(
      createHash("sha256")
        .update(readFileSync(join(dir, file)))
        .digest(),
    );
  }
  return hash.digest("hex");
}
export function verifyBundle(game) {
  if (game.bundle !== digest(game))
    throw Error("Bundle does not match pin for " + game.id);
  return bundleDir(game);
}
export async function bundle(game) {
  const { build } = await import("vite");
  const root = folder(game.id);
  const outDir = bundleDir(game);
  mkdirSync(outDir, { recursive: true });
  // Compile only browser entry points. Never load the game's environment, plugins or public directory.
  await build({
    root,
    configFile: false,
    envDir: false,
    publicDir: false,
    build: {
      outDir,
      emptyOutDir: true,
      sourcemap: false,
      lib: {
        entry: { art: join(root, "art.js"), play: join(root, "game.js") },
        formats: ["es"],
        fileName: (_, name) => name + ".js",
        cssFileName: "style",
      },
      rolldownOptions: {
        external: ["./kit/pixels.js"],
        output: { minify: true },
      },
    },
  });
  writeFileSync(
    join(outDir, "game.js"),
    'import "./style.css";export {mount} from "./play.js";\n',
  );
  if (game.id === "smack-town") {
    const { client, engine } = await import("./smack.mjs");
    await client(join(outDir, "arena"));
    await engine();
  }
  return digest(game);
}
