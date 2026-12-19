# Devlop Arcade

A same-origin PWA and one independently runnable game. The hub owns login, navigation, installation, presence and notifications. Whack-a-Mole runs in guest mode without an account. Scores and sound preferences are local to a browser.

## Local run

Use Node 24, npm and Python 3. Keep the two repos beside one another. When starting from the archive, use its included Git bundles to preserve the game commit required by Actions.

```sh
git clone whack-a-mole.bundle whack-a-mole
git clone devlop-arcade.github.io.bundle devlop-arcade.github.io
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

## Release checklist

1. Verify org access using the kjhunkler account. Under GitHub organization settings, grant the ChatGPT GitHub app access to the two repos and any relevant existing work, including organization approval or SSO if required. Inspect existing branches before pushing. If absent, create **empty** repos in devlop-arcade after visibility approval. Confirm that the org plan allows Pages with the chosen repo visibility. A private source repo can still have a publicly served site. Confirm separate approval for publishing the game bundle and deploying the database and sender. No workflow runs on push.
2. In [SpacetimeAuth](https://spacetimedb.com/docs/core-concepts/authentication/spacetimeauth/creating-a-project/) create a project and public browser OIDC client. Enable email magic links, configure outgoing email and restrict login methods to email. Use authorization code and PKCE. Register exactly `https://devlop-arcade.github.io/callback/` including the final slash and allow origin `https://devlop-arcade.github.io`. No client secret in the app. For local testing use a separate development client with the same callback path on the chosen localhost origin. The app requests openid profile email, uses the ID token for the database and retains the OIDC session in same-origin browser storage. Sign-out clears the app session and attempts to unsubscribe this browser. The provider may retain its SSO cookie. Expired sessions require a new login.
3. Choose a unique Maincloud database name. Run `spacetime login` as the database administrator. Set clientId in spacetimedb/src/config.ts to the public OIDC client ID. Leave owner empty until you have verified the owner's actual identity. Empty identifiers disable the corresponding access. Never grant privileges by name or email.
4. Provision a dedicated sender identity in a private shell. Keep the token and VAPID private key in the worker's secret store. Use a secure temporary directory outside the checkout and remove these files after import.

```sh
umask 077
secrets=$(mktemp -d)
curl -fsS -X POST https://maincloud.spacetimedb.com/v1/identity > "$secrets/worker.json"
node --input-type=module -e "import {generateVAPIDKeys} from 'web-push';console.log(JSON.stringify(generateVAPIDKeys()))" > "$secrets/vapid.json" # run inside sender/
```

5. Put the worker JSON's identity (hex only) in the server config as worker. From the hub run `spacetime publish --server maincloud -p spacetimedb YOUR_DATABASE_NAME` after deployment approval. Review prompts. After schema changes run `spacetime generate --lang typescript -o src/bindings -y` and check in bindings. Only public identifiers belong in config. Tables are private. The sender can see pending test deliveries, and only for the configured owner. Connections heartbeat every 25 seconds, expire after 75 seconds with a 15-second sweep, and disappear on disconnect. A game tab takes priority over a lobby tab.
6. Run one Node 24 background worker from a checkout of the hub on a private service with outbound HTTPS and WebSockets. Install with `npm ci && npm ci --prefix sender`, run `npm start --prefix sender`, and enable restart on failure. Supply DB_URI=https://maincloud.spacetimedb.com, DB_NAME, WORKER_TOKEN from worker.json, VAPID_CONTACT (mailto address), VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY from vapid.json. No public HTTP port. SpacetimeDB procedures support HTTP and environment secrets, but the chosen web-push implementation imports node:https and Node cryptography unavailable in the TypeScript module runtime. The worker handles encryption, signing and delivery. Only Apple, FCM, Mozilla and selected Windows push hosts are allowed. Pending jobs expire after five minutes. Failed tests can be retried manually. HTTP 404/410 removes stale subscriptions. Monitor worker logs without logging tokens, endpoints or keys.
7. Add hub Actions **variables** VITE_CLIENT_ID, VITE_DB_URI=https://maincloud.spacetimedb.com, VITE_DB_NAME and VITE_VAPID_PUBLIC_KEY. For a private game add the Actions **secret** GAMES_READ_TOKEN with Contents read only on the approved game repo. Never put secrets in VITE_ values. To test locally put the four public settings in .env.local. Build and inspect dist. Protect main and the github-pages environment with review where supported.
8. After approvals, set the two origin remotes to https://github.com/devlop-arcade/whack-a-mole.git and https://github.com/devlop-arcade/devlop-arcade.github.io.git using `git remote set-url origin URL` in each clone. For empty repos push the game's main first, then the hub's main with `git push -u origin main`. Preserve existing work through reviewed branches if repos already exist. Choose GitHub Actions in Pages settings. Run **Approved arcade release** manually on main. Only hub/dist is published.
9. Sign in with the approved owner's SpacetimeAuth account, save a display name, then copy **Account → My database identity**. Verify the account independently. Set owner to that hex identity in the server config, commit the config change privately and republish the same database without resetting data. Reload. Settings should now offer a test to that owner's subscribed devices. GitHub ownership alone does not establish SpacetimeDB identity.

### Physical iPhone acceptance gate

Use iOS 16.4+ and the actual HTTPS origin. Open in Safari, Share → Add to Home Screen, enable Open as Web App if offered, and launch from the icon. Start sign-in, switch to Mail and follow the magic link. Confirm the installed app finishes the original PKCE flow, creates the name and stays signed in after a game launch, direct reload and relaunch. If Safari receives the callback in separate storage, record the failing context and iOS version. Never transfer tokens or callback URLs manually. A Safari-only session fails this gate.

Sign a second player in on another device and confirm the game appears in Friends, then returns to the lobby or disappears on disconnect. Turn on notifications from Settings on the owner iPhone. Close the installed app, sign into the same owner account on desktop, and send the test from desktop Settings. Confirm a real lock-screen notification, tap to reopen, then disable notifications on the phone and repeat to check revocation. Record actual receipt separately from any provider status. Also verify desktop installation and a cached offline round. These physical checks remain outstanding.

## Add a game

Start a new repo from the game files with a new package name, original artwork, a standalone index and Vite scripts. Export mount(root) returning cleanup, hero and cover SVG markup from game.js. Namespace CSS and local scores. Do not implement login, service workers, redirects or token handoffs in a game. Keep runtime dependencies self-contained. Review the exact code as trusted first-party JavaScript because it shares the hub origin.

Add an actions/checkout step alongside whack-a-mole with the reviewed full 40-character SHA and sibling path. Add that path to Vite's development allowlist. Add a route, card and mount branch in src/main.ts, register the slug in vite.config.js and src/session.ts, and update the server heartbeat allowlist and Friends label. Include only offline-capable routes in the service worker precache. Add tests for direct URL, refresh, mobile play and cleanup. Republish the module before enabling the new slug. Upgrade an approved game by reviewing its diff, updating the SHA in the hub workflow and rerunning the checks.
