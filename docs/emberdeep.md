# Emberdeep

[Play](https://devlop-arcade.github.io/emberdeep/) · [Private game source](https://github.com/devlop-arcade/emberdeep)

## Shared world

Hearthwick has six villagers and three dungeon gates. Each leads to a different persistent shared dungeon in the same SpacetimeDB database. They are logical zones on one service. No match host, code, private instance or process per party is needed. The registry seat limit is for room games. It does not cap this world. Join uses the selected player’s ephemeral seat to highlight that player and guide travel through the relevant gate. Players keep their own position, including after the other person leaves.

The database commits every step, transaction, kill and harvest. It retains one hero per identity and profile slot, including their current location, inventory, vault, quest state and renown. Offline heroes disappear from public presence. Depleted resources use server timestamps. Their clocks continue while empty without a per-second scheduled job. Enemies retain partial damage until killed and reset at their respawn deadline. A player can wave or spend a tonic to heal a neighbor. Standing inside a marked enemy strike during its impact window costs HP. The client ticks even if the player is standing still near a foe. The final strike earns the reward. There is no PvP. Players can trade finds at the market.

## Integration

The Emberdeep route alone subscribes to explorers and realmState. Signed-in participants also subscribe to myHeroes, filtered by authenticated account. Only the current profile's hero enters the SDK snapshot. Spectators get public appearance, HP, location, game activity and shared map changes. The SDK sends action and target to venture. The database checks identity, active profile and game, movement, costs, range, inventory and cooldowns. The generic score and frame endpoints reject this game. Renown comes from the server. Guests use a separate browser practice save with no leaderboard credit.

To edit the game, clone its private repo beside the hub. Use Node 24 and run `npm ci && npm test && npm run build` there. Copy reviewed world.ts to spacetimedb/src/ember.ts when changing game rules. Keep persisted saves backward compatible. After server schema changes regenerate bindings. Push the game, pin its bundle, run hub verification and the isolated database suite, then release the server before Pages. Never publish the local identity fixture. See README.md for commands.

## The lost ferry

The overhead world uses continuous coordinates, directed movement, rolls and jumps. The public numeric position packs x, y, facing and airborne state. Old heroes enter the central square with their pack and vault. Resource keys use a new land namespace. Keep each region’s site order stable. Three trails lead to Willowmere, Coppersong Vale and Frostfell. The beacon is a permanent collective project. Hero finds are private until explicitly traded. Barrels and luggage stay depleted across logouts. Night returns on a twelve-minute cycle.

## Lantern nights and equipment

Each game command is validated on the server. Staff bolts resolve along a narrow cone, blade swings in a short arc, and a perfect hit lands during the last 445 ms of a warning. Jump and roll windows use server time. Combat advances with submitted actions, including automatic nearby movement ticks while the app is open. There is no combat simulation for disconnected players. Public appearance includes equipped items.

Ferry repairs, village projects and nightly lantern count live in the public realm data. The shared market has 99 slots. Only the item index and fixed price appear publicly. The private emberLots table maps each open listing to a hero. The server escrows a single find and settles both heroes and the world atomically. A withdrawal or completed purchase removes the slot. Sale proceeds go into the seller’s vault. No payments or external services are involved.

## Guardian trials

Moss Vault uses an ordered stone sequence. Cinder Mine uses three linked burners. Star Crypt stores three compass bearings. Each dungeon saves its own puzzle in the public realm under `trial/<zone>`. Anyone standing at the appropriate stone can advance it, including a traveler who logs in later. A solved gate stays open until the defeated guardian respawns two minutes later. The first action of any hero caught inside returns them to the outer landing. Earlier saves move once to the entrance of their existing dungeon to avoid new wall footprints.

The game draws the same wall rectangles and attack shapes checked in the reducer. Assisted travel in routes.js only chooses headings. The server checks every step and line of sight. The first ten dungeon site IDs remain stable. The new rooms use a separate hall namespace for subsequent sites.

The guardian becomes briefly invulnerable at half health, then uses a second set of attacks. Three blade hits with at most 1.1 seconds between strikes add four damage on the third. A gold hit after a pause of at least 625 ms parries the imminent attack from that particular enemy. An early follow-up still earns the normal timing bonus.

## The Thirteenth Bell

Three public interior zones share each hero’s current position, the existing Watch and Join controls and the existing database. Copper Kettle is zone 7, Tide Archive is 8 and Hush Foundry is 9. Their thresholds, furniture footprints and resident paths live in the shared rules. Residents pause at waypoints on repeating routes. Position is computed from the clock on both sides and the reducer uses its own time to check interaction distance. Only the browser calculates assisted routes.

The first hero to find Pepper and examine the painted tide opens the foundry for everyone. The public realm stores the open door in `foundry` and the three completed bell parts in `chime.hp`. Its bits represent the yoke, clapper and chain, in that order. The server charges materials once per part. A later traveler can enter the restored workshop and learn a free sigil after discovering their own clues.

Personal clues, once-per-hero materials, once-per-game-day supper, four inscription ranks and the active sigil stay in the private hero record. Only the equipped matching item receives the active bonus. New fields have defaults for prior saves. A hero inside a new exterior wall moves to the square once. The existing world keys, vaults and inventories are unchanged.

The isolated browser test has two local identities visit the inn together with a read-only spectator. It checks clue isolation and the other player's access to the newly opened foundry. Gameplay tests in the game repo walk the full story, test shared donations and verify all four combat effects.
