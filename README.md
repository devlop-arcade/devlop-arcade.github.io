# Devlop Arcade

A same-origin PWA and one independently runnable game. The hub owns login, navigation, installation, presence and notifications. Whack-a-Mole runs in guest mode without an account. Scores and sound preferences are local to a browser.

## Local run

Use Node 24, npm and Python 3. Keep the two repos beside one another.

```sh
git clone https://github.com/devlop-arcade/whack-a-mole.git
git clone https://github.com/devlop-arcade/devlop-arcade.github.io.git
cd devlop-arcade.github.io
npm ci
npm run dev
```

In this workspace the clones already exist. To run the standalone game, run `npm ci && npm run dev` inside whack-a-mole. To exercise installation and offline support, use `npm run build && npm run preview` in the hub. Vite development mode skips service worker registration. The production build writes physical index files for /, /games/, /friends/, /callback/ and /whack-a-mole/. Serve dist at the origin root.

### Repeat the checks

```sh
npm ci
npm ci --prefix sender
npm ci --prefix spacetimedb
npx playwright install chromium
npm run check
npm run build
npm test
# Separate terminal with SpacetimeDB CLI 2.19.0
spacetime start -l 127.0.0.1:3000 --in-memory
# From the hub, with spacetime on PATH
npm run test:db
```

Set CHROMIUM=/usr/bin/chromium for a system installation. The database suite needs ports 3000 and 4190 and takes roughly 90 seconds. Use an isolated development instance. It creates uniquely named test databases. One runs the locked production code. Another replaces the external issuer check in an ignored .local-db copy to accept local identities. Never publish this copy. The browser fixture seeds the OIDC user store, skipping Mail and the provider. It checks two players, two tabs, naming, editing, refresh, current game and logout. SDK tests cover disconnect, idle expiry, permissions and queue visibility. A child process intercepts the Web Push HTTPS request and simulates HTTP 410. No provider or phone is contacted. The static suite runs a timed round, reloads offline and checks mobile navigation and unsolicited permission calls.

## Production release

The [hub](https://devlop-arcade.github.io/) and [Whack-a-Mole](https://devlop-arcade.github.io/whack-a-mole/) share one Pages origin. The public game source lives in [devlop-arcade/whack-a-mole](https://github.com/devlop-arcade/whack-a-mole). Clone it and this repo as siblings.

Select **Approved arcade release** in GitHub Actions and dispatch on main. The workflow checks out the game at its reviewed commit, builds the hub, tests the static files and uploads only hub/dist to Pages. Pushing a change alone does not publish it. The Pages source must be GitHub Actions. Keep .env.production limited to browser-visible configuration. For a private game checkout, set GAMES_READ_TOKEN using a fine-grained read-only Actions secret for that game.

### Login and database

The [Maincloud database](https://spacetimedb.com/devlop-arcade) uses SpacetimeAuth with email login enabled, anonymous login disabled, a public web client, authorization code with PKCE and exactly one callback at https://devlop-arcade.github.io/callback/. The OIDC session is kept in same-origin browser storage. Logout clears the local session and attempts to unsubscribe the current device. The identity provider may retain an SSO cookie. Expired sessions require another sign-in.

Use the SpacetimeDB 2.19.0 CLI. After reviewing changes, run `spacetime publish --server maincloud -p spacetimedb devlop-arcade --delete-data=never`. After schema changes run `spacetime generate --lang typescript -o src/bindings -y` and check in the bindings. Tables are private. Connections heartbeat every 25 seconds and expire after 75 seconds with a 15-second sweep. Disconnects remove the tab immediately. A game tab takes priority over a lobby tab.

### Push sender

Cloudflare Worker devlop-arcade-push runs on a one-minute cron schedule with no public endpoint. It polls the sender-only outbox via Maincloud SQL, encrypts and signs with @block65/webcrypto-web-push, then completes the job via the finish reducer. Only the verified owner's test is supported. No activity alerts. HTTP 404 and 410 remove stale subscriptions. Transient failures can retry until the five-minute queue expiry. A successful HTTP response alone does not prove device receipt.

Rebuild from sender/ with `npm ci && npm test && npm run build`. Upload dist/worker.mjs as the scheduled module, preserving secret bindings WORKER_TOKEN and VAPID_PRIVATE_KEY and the public binding VAPID_PUBLIC_KEY. The worker token must match the dedicated sender identity in the database module. Do not use a database administrator token. Rotate the VAPID key pair together and renew subscriptions after a key rotation. The standalone Node sender is an alternative development implementation for a separate local database. Never run both against production.

Keep all session tokens, signing keys and subscription data out of Git, build output and URLs. Set the optional server environment variable `ARCADE_OWNER` on the Maincloud database to the verified owner’s 64-character hex database identity. Use the database environment settings or pass it in the publishing process environment. Leave it out of Git and the frontend. An empty owner disables sending. Never infer ownership from the display name or sign-up order.

### Physical iPhone acceptance gate

Use iOS 16.4+ and the actual HTTPS origin. Open in Safari, Share → Add to Home Screen, enable Open as Web App if offered, and launch from the icon. Start sign-in, switch to Mail and follow the magic link. Confirm the installed app finishes the original PKCE flow, creates the name and stays signed in after a game launch, direct reload and relaunch. If Safari receives the callback in separate storage, record the failing context and iOS version. Never transfer tokens or callback URLs manually. A Safari-only session fails this gate.

Sign a second player in on another device and confirm the game appears in Friends, then returns to the lobby or disappears on disconnect. Turn on notifications from Settings on the owner iPhone. Close the installed app, sign into the same owner account on another device, and send the test from Settings there. With one phone, queue a test, immediately close the installed app and confirm that it was closed before the next scheduled check. Confirm a real lock-screen notification, tap to reopen, then disable notifications on the phone and repeat to check revocation. Record actual receipt separately from any provider status. Also verify desktop installation and a cached offline round. These physical checks remain outstanding.

## Add a game

Start a new repo from the game files with a new package name, original artwork, a standalone index and Vite scripts. Export mount(root) returning cleanup, hero and cover SVG markup from game.js. Namespace CSS and local scores. Do not implement login, service workers, redirects or token handoffs in a game. Keep runtime dependencies self-contained. Review the exact code as trusted first-party JavaScript because it shares the hub origin.

Add an actions/checkout step alongside whack-a-mole with the reviewed full 40-character SHA and sibling path. Add that path to Vite's development allowlist. Add a route, card and mount branch in src/main.ts, register the slug in vite.config.js and src/session.ts, and update the server heartbeat allowlist and Friends label. Include only offline-capable routes in the service worker precache. Add tests for direct URL, refresh, mobile play and cleanup. Republish the module before enabling the new slug. Upgrade an approved game by reviewing its diff, updating the SHA in the hub workflow and rerunning the checks.
