# Shared game SDK and artwork

Export `mount(root, arcade)` from game.js. Return a function that stops timers, animation, audio, input and subscriptions. Do not assume a session is available on mount. A standalone page can call mount with just the root. The hub supplies the SDK from src/sdk.ts and calls cleanup on page exit.

| API | Behavior |
| --- | --- |
| arcade.gameId | Registry slug |
| arcade.session() | Current player nickname or null, online flag, friend nicknames and games, and match state |
| arcade.subscribe(fn) | Immediately renders the current snapshot, then updates. Returns an unsubscribe function |
| arcade.signIn() | Opens the hub account dialog |
| arcade.scores.best() | Highest available personal score for the active game and profile |
| arcade.scores.submit(n) | Records a non-negative integer locally and submits it when signed in and connected |
| arcade.achievements.unlock(slug) | Returns true on first unlock, using lower-case letters, digits and dashes |
| arcade.achievements.has(slug) | Reads local and synchronized achievements |
| arcade.sendFrame(values) | Publishes the caller's numeric game state for peers and spectators |

The match snapshot contains watching, ended, seat and members. Each member has seat, host, name and values. Render names with textContent. Each seat can publish only its own frame. Use complete snapshots of at most 64 unsigned 32-bit integers. Do not encode free text or private data. Send on meaningful changes. The hub coalesces rapid updates and the server limits frame frequency. Frame state is for rendering, not authority over other players. Use game-specific server reducers for authoritative rules or private information.

Friends offers Watch for active games. The Watch route renders a read-only game using the same art and layout. Guests can watch. Join appears only for matches with open seats and requires sign-in. Links carry only an ephemeral public match number in the fragment. Nobody has to type a code. The database verifies capacity, game, profile and duplicate seats. When a host leaves, the match ends. The template demonstrates score changes between two seats.

## Design kit

Use the shared dark iron background, teal indicators, warm brass actions and the bundled Jersey 10 pixel typeface. Keep body copy readable. kit/theme.css defines --ink, --plate, --metal, --edge, --rim, --gold, --copper, --cream, --text, --muted, --aqua and --display. Use .arc-panel, .arc-title, .arc-cta and .arc-display for panels, headings, primary controls and readouts. Keep touch controls at least 44 CSS pixels where practical.

Import the SVG utilities from ./kit/pixels.js. sprite, gear, spark, pipe, group, rect and svg work without a canvas. Export trusted static SVG strings from art.js for hero (360 × 132, action on the right), cover (100 × 54) and a unique square icon (40 × 40). Avoid SVG scripts, external dependencies and injected names. Each leaderboard tab uses its game's icon. The hub's brass emblem is rendered to 192 and 512 pixel PNGs by npm run icons.

The hub resolves ./kit/pixels.js to its canonical version and supplies the shared CSS. Standalone games import ./kit/theme.css in index.html. Use `npm run sync:kit -- slug` in the hub to refresh the standalone copy. Review and commit the game separately.

Emberdeep uses [persistent world state](emberdeep.md) instead of temporary match frames. Only its route receives the world capability.
