# SmackTown

The [private source](https://github.com/devlop-arcade/smack-town) is a copy of kjhunkler/SmackTown. The arcade serves the pinned browser build at [/smack-town/](https://devlop-arcade.github.io/smack-town/) under the hub's existing manifest, account callback and service worker. The online game assets are fetched on demand. Standalone PeerJS, room codes, voice, character borrowing and the old account and installation flows are disabled in this edition.

## How it works

- Host fight opens a public room. Friends and Home link to Join and Watch using the public room number in the fragment. Join requires a signed-in profile. Watch uses a public snapshot and no player seat. Joining an active round spawns a new fighter. Closing or reloading the host ends the room. Leaving a fight forfeits a seat and can end a duel. A returning guest can enter the lobby or a still-active fight.
- The trusted wrapper owns the arcade SDK. It passes a display name, an ephemeral seat, public fight state and game preferences to the sandbox. Only the wrapper can call the database. Settings and designs stay in profile-scoped browser storage. No token, email, device ID or account ID goes into the game. Public spectator data includes player names, equipped builds, lobby activity and the live match.
- The database checks the authenticated connection, selected profile, membership and host authority. It simulates the original game in server time as controls arrive, with bounded catch-up. A paused room consumes no simulation ticks. Last-hit credit comes from the server's KO event. Each opposing human KO adds one lifetime kill for that profile within the same transaction. Bots, self-outs, team kills, disconnects, practice, training and expeditions are excluded. The client cannot submit totals. This starts a new arcade record with no retroactive standalone scores.
- Public lobby rows are separate from the private simulation. Only clients at a match subscribe to its video row. The host's disconnect clears the room. Use the hub's existing connection expiry for an abandoned tab.

## Changes and release

Clone the source beside the hub under `../smack-town`. Run `npm run setup` in the hub. Follow the game's AGENTS.md for its tests, version bump and push. Run `npm run pin -- smack-town --bundle` in the hub. This regenerates both the sandbox browser assets and the server module from the same commit. Review both changes. Never edit generated files by hand. A clean CI checkout can verify the pinned bundle without private repository credentials.

Run `npm run verify` and the isolated database suite in the README. The latter drives two authenticated local test players using the regular controls, checks lifetime credit on a family profile, rejects forged scores and uses Chromium to verify joining, watching, refreshing and cleanup. Publish with data deletion disabled before deploying the matching hub release. The private game repo has no independent Pages deployment on main.
