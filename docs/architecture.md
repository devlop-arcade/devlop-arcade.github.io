# Hub and game boundaries

One origin provides one OIDC session, one root service worker and one manifest. The hub builds physical Pages entries for Home, Games, Friends, the single uncached callback and each approved game. The Vite catalog loads each game's artwork up front and the game module on demand. Precache is limited to public build assets and offline-capable routes. Dynamic scores, frames, account responses and the callback route never enter the asset cache.

The first enabled entry is featured. The game grid and leaderboard picker, route allowlist, presence names, offline state and database game limits all derive from games.json. Local drafts live in .local-games.json and are excluded from releases. Presence and publishing of game results require a server-recognized game. All approved code runs on the same origin and is trusted. Review imports and dependencies before pinning.

## Identity and privacy

One SpacetimeAuth login owns a primary display name and up to 12 additional nicknames. Each tab picks a profile, remembers it through reloads and uses its own connection. The last choice is the default for new tabs. This is convenient shared access. Anyone who can use the same login can switch and edit those profiles. There is no PIN or independent recovery. The server verifies ownership of each slot. Session expiry and disconnect remove the seat, numeric frame and selected slot. Other tabs stay online.

The public activity view contains active display names, game and ephemeral match and seat numbers. The caller sees its own slot on owned rows only. Spectators receive numeric gameplay updates. A lobby tab does not replace a playing tab. Public top tens show the best score per profile and game, ranked by descending score and name for ties. Guests have device-local progress. Signed-in online play updates a private personal best and achievements. The server checks ownership, current game, score bounds and input size. Gameplay is client-reported. Treat rankings as casual and do not base prizes or payments on them.

## Connection recovery

The browser SDK [exchanges the login credential for a short-lived WebSocket ticket](https://spacetimedb.com/docs/core-concepts/authentication/usage/). Its 60-second lifetime controls entry. The first heartbeat must present a fresh ticket. The module continues to check the authenticated issuer and audience and only accepts an expired ticket on the same open connection with the same identity and an active session. Heartbeats run every 25 seconds. A gap over 75 seconds requires a fresh connection even before the cleanup job runs.

The hub watches the ID token's expiry separately. It uses oidc-client-ts silent sign-in, the same uncached callback and a Web Lock shared by the tabs. Each tab keeps its own profile slot. The browser may require interactive login if it cannot use the provider's cookie.

On a transport failure the hub releases pending game actions and resubscribes with a fresh ticket. Retries back off while the network is up. Returning online wakes the connection immediately. Returning to the foreground checks presence. Emberdeep pauses input, clears held movement and reloads the saved hero. Never resend a command when the database may have committed it before the reply was lost.

## Multi-repo work

An agent can work from a fresh hub checkout, inspect sibling repos and use separate commits for each. Use different parent directories for concurrent agents working on the same game. Agents can publish their game branches independently, then reconcile games.json in the hub. GitHub access is per repository. The hub cannot grant repo administration privileges.
