# Create and integrate a game

Start in the hub after setup. For example, to prototype Brass Dash run

```sh
npm run new:game -- brass-dash "Brass Dash"
npm run dev
```

Open /brass-dash/ on the development server. Restart Vite after changing the registry. The generator makes ../brass-dash a new Git repo with a suggested remote, the game-template starter and a kit snapshot. It refuses to overwrite an existing directory. For standalone development run `npm ci && npm run dev` in that sibling. The starter shows how two players use separate seats. Replace the sample interaction, sprite and styling. Keep the SDK optional so standalone play works.

Review .local-games.json. Set a short title and description, maxPlayers from 1 through 8, a positive 32-bit maxScore and offline only after an offline test. The script uses a two-seat starter. Set maxPlayers to 1 for single-player titles. A draft has no production database presence. Use the isolated browser test fixture in tests/browser.ts to exercise a new protocol before publishing.

When the user needs a new GitHub repo, include the generator's direct link, for example [create brass-dash](https://github.com/new?owner=devlop-arcade&name=brass-dash&visibility=private). Keep it empty. The connector can usually push once it exists. With permission, push the reviewed game branch first. Check the remote, then run

```sh
npm run pin -- brass-dash
npm run verify
```

Pinning requires a clean checkout whose commit is on a remote branch. It removes the local draft and records a full SHA. Inspect the registry diff. Publish server allowlist changes before releasing a new route. The existing workflow supports all registry entries without a separate deployment per game. A direct private source checkout requires repository read access in the build. The bundled release option below avoids that dependency. Assets and bundled code on Pages are public.

The canonical template is game-template/ plus kit/. A separate GitHub template can mirror those files. The generator has no network dependency on that mirror.

## Private source with a public browser build

For a JS and CSS game like [Spark Tap](https://github.com/devlop-arcade/spark-tap), push a clean game commit. Run `npm run pin -- spark-tap --bundle` from the hub. Later pins automatically regenerate the bundle. Review and commit games.json and bundles/spark-tap together. The public browser modules contain the playable code, CSS and artwork. Leave secrets and private data out of them. The bundler skips standalone HTML, source maps, tests, configuration files and private repo history.

The registry pins both the full source commit and a digest covering the ID, revision and browser files. Production always verifies and builds from those files. No private checkout or token is required for Pages. The development server prefers a sibling source checkout if present. After cloning a game restart Vite. In the absence of source access the hub still runs the approved bundle. Refresh the kit and run the game tests before pinning.
