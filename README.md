# Devlop Arcade

A same-origin PWA with [Whack-a-Mole](https://devlop-arcade.github.io/whack-a-mole/) and [Spark Tap](https://devlop-arcade.github.io/spark-tap/). The hub owns login, navigation, installation, presence and notifications. Both games support guest play and cached offline rounds. Signed-in players can switch family profiles from Account. Nicknames, live games and top scores are public. Use nicknames without personal details. Guests can watch from Friends and play with local progress.

[Agent instructions](AGENTS.md) · [Architecture](docs/architecture.md) · [Create a game](docs/creating-games.md) · [Shared SDK and pixel kit](docs/sdk.md) · [Releases](docs/deployment.md)

## Local run

Use Node 24, npm and Python 3. Keep game checkouts beside the hub.

```sh
git clone https://github.com/devlop-arcade/devlop-arcade.github.io.git
cd devlop-arcade.github.io
npm run setup
npm run dev
```

Setup clones public pins and verifies the compiled Spark Tap files. To edit [Spark Tap](https://github.com/devlop-arcade/spark-tap), clone its private repo beside the hub and restart the development server. To run the standalone game, run `npm ci && npm run dev` inside whack-a-mole. To exercise installation and offline support, use `npm run build && npm run preview` in the hub. Vite development mode skips service worker registration. The production build writes physical index files for /, /games/, /friends/, /callback/ /whack-a-mole/ and /spark-tap/. Serve dist at the origin root.

### Repeat the checks

```sh
npx playwright install chromium
npm run verify
# Separate terminal with SpacetimeDB CLI 2.19.0
spacetime start -l 127.0.0.1:3000 --in-memory
# From the hub, with spacetime on PATH
npm run test:db
```

Set CHROMIUM=/usr/bin/chromium for a system installation. The database suite needs ports 3000 and 4190 and takes about two minutes. Use an isolated development instance. It creates uniquely named test databases. One runs the locked production code. Another uses the local issuer and audience in an ignored .local-db copy while retaining the production session checks. Never publish this copy. The browser fixture seeds the OIDC user store and simulates the provider for renewal and sign-in fallback. Mail is skipped. It checks two players, two tabs, naming, editing, refresh, current game and logout. Tests also cover a connection active for 100 seconds, idle expiry, interrupted and unacknowledged game actions, offline recovery, permissions and queue visibility. A child process intercepts the Web Push HTTPS request and simulates HTTP 410. No provider or phone is contacted. The static suite runs a timed round, reloads offline and checks mobile navigation and unsolicited permission calls.

## Production release

The [hub](https://devlop-arcade.github.io/) and [Whack-a-Mole](https://devlop-arcade.github.io/whack-a-mole/) share one Pages origin. The public game source lives in [devlop-arcade/whack-a-mole](https://github.com/devlop-arcade/whack-a-mole). Clone it and this repo as siblings.

Every push to the hub’s main branch starts **Approved arcade release**. Pull requests run checks only. You can also rerun the release manually on main. The workflow checks out public game sources or verifies a pinned browser bundle, builds the hub, tests the static files and uploads only hub/dist to Pages. Verify the deployment job and the live game after each release. The Pages source must be GitHub Actions. Keep .env.production limited to browser-visible configuration. For a private game checkout, set GAMES_READ_TOKEN using a fine-grained read-only Actions secret for that game.

### Login and database

The [Maincloud database](https://spacetimedb.com/devlop-arcade) uses SpacetimeAuth with email login enabled, anonymous login disabled, a public web client, authorization code with PKCE and exactly one callback at https://devlop-arcade.github.io/callback/. The OIDC session is kept in same-origin browser storage. Logout clears the local session and attempts to unsubscribe the current device. The identity provider may retain an SSO cookie. Interactive sign-in requests offline access so the hub can renew an expiring ID token without depending on third-party cookies. Older sessions use silent sign-in. Backgrounded pages defer renewal until visible and retry interrupted requests. If the provider needs interaction, sign in again to resume the same profile.

Use the SpacetimeDB 2.19.0 CLI. After reviewing changes, run `spacetime publish --server maincloud -p spacetimedb devlop-arcade --delete-data=never`. After schema changes run `spacetime generate --lang typescript -o src/bindings -y` and check in the bindings. Private tables hold accounts, device subscriptions and simulation state. SmackTown lobby and video tables are public. Connections heartbeat every 25 seconds and expire after 75 seconds with a 15-second sweep. Disconnects remove the tab immediately. A game tab takes priority over a lobby tab.

### Push sender

Cloudflare Worker devlop-arcade-push runs on a one-minute cron schedule with no public endpoint. It polls the sender-only outbox via Maincloud SQL, encrypts and signs with @block65/webcrypto-web-push, then completes the job via the finish reducer. Only the verified owner's test is supported. No activity alerts. HTTP 404 and 410 remove stale subscriptions. Transient failures can retry until the five-minute queue expiry. A successful HTTP response alone does not prove device receipt.

Rebuild from sender/ with `npm ci && npm test && npm run build`. Upload dist/worker.mjs as the scheduled module, preserving secret bindings WORKER_TOKEN and VAPID_PRIVATE_KEY and the public binding VAPID_PUBLIC_KEY. The worker token must match the dedicated sender identity in the database module. Do not use a database administrator token. Rotate the VAPID key pair together and renew subscriptions after a key rotation. The standalone Node sender is an alternative development implementation for a separate local database. Never run both against production.

Keep all session tokens, signing keys and subscription data out of Git, build output and URLs. Set the optional server environment variable `ARCADE_OWNER` on the Maincloud database to the verified owner’s 64-character hex database identity. Use the database environment settings or pass it in the publishing process environment. Leave it out of Git and the frontend. An empty owner disables sending. Never infer ownership from the display name or sign-up order.

### Physical iPhone acceptance gate

Use iOS 16.4+ and the actual HTTPS origin. Open in Safari, Share → Add to Home Screen, enable Open as Web App if offered, and launch from the icon. Start sign-in, switch to Mail and follow the magic link. Confirm the installed app finishes the original PKCE flow, creates the name and stays signed in after a game launch, direct reload and relaunch. If Safari receives the callback in separate storage, record the failing context and iOS version. Never transfer tokens or callback URLs manually. A Safari-only session fails this gate.

Sign a second player in on another device and confirm the game appears in Friends, then returns to the lobby or disappears on disconnect. Turn on notifications from Settings on the owner iPhone. Close the installed app, sign into the same owner account on another device, and send the test from Settings there. With one phone, queue a test, immediately close the installed app and confirm that it was closed before the next scheduled check. Confirm a real lock-screen notification, tap to reopen, then disable notifications on the phone and repeat to check revocation. Record actual receipt separately from any provider status. Also verify desktop installation and a cached offline round. These physical checks remain outstanding.

## Add a game

Use `npm run new:game -- your-slug "Your title"`. Follow [the game guide](docs/creating-games.md) to preview, test, publish and pin your game. The two-seat starter is available locally and never appears in the public game grid.

## Persistent worlds

[Emberdeep](docs/emberdeep.md) uses its own server rules for shared dungeons, character saves and renown. Its browser demo uses a separate local save.

### Fruit Wars

[Play the arcade edition](https://devlop-arcade.github.io/fruit-wars/) or open its [private source](https://github.com/devlop-arcade/fruit-wars). This adaptation of [seven-cycle-chess](https://github.com/kjhunkler/seven-cycle-chess) supports 11 maps and two to eight armies. Grand orchard starts with four. Fog of war and full elimination are on by default. Your team sees its posts and their neighbors. Your crown moves to your largest remaining garrison when captured. Hosts can change both settings under Rules before friends join. Public spectators see the entire board. Choose Teams on a four-, six- or eight-army board. Friends can replace live bots without restarting a round. Watch is read-only. The host checks orders and simulates the match until leaving. Faster victories earn more points on the casual leaderboard.

Tap two linked posts or drag between them to send troops. Tap an active post to cancel. Hold and slide to a fruit to change production, or select a post and use the fruit row. The hub offers Fullscreen in every game and fills the available window when the browser lacks native support.
