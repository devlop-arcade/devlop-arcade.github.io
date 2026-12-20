# Emberdeep

[Play](https://devlop-arcade.github.io/emberdeep/) · [Private game source](https://github.com/devlop-arcade/emberdeep)

## Shared world

Hearthwick has six villagers and three dungeon gates. Each leads to a different persistent shared dungeon in the same SpacetimeDB database. They are logical zones on one service. No match host, code, private instance or process per party is needed. The registry seat limit is for room games. It does not cap this world. Join uses the selected player’s ephemeral seat to highlight that player and guide travel through the relevant gate. Players keep their own position, including after the other person leaves.

The database commits every step, transaction, kill and harvest. It retains one hero per identity and profile slot, including their current location, inventory, vault, quest state and renown. Offline heroes disappear from public presence. Depleted resources use server timestamps. Their clocks continue while empty without a per-second scheduled job. Enemies retain partial damage until killed and reset at their respawn deadline. A player can wave or spend a tonic to heal a neighbor. Standing inside a marked enemy strike during its impact window costs HP. The client ticks even if the player is standing still near a foe. The final strike earns the reward. There is no PvP or player trading.

## Integration

The Emberdeep route alone subscribes to explorers and realmState. Signed-in participants also subscribe to myHeroes, filtered by authenticated account. Only the current profile's hero enters the SDK snapshot. Spectators get public appearance, HP, location, game activity and shared map changes. The SDK sends action and target to venture. The database checks identity, active profile and game, movement, costs, range, inventory and cooldowns. The generic score and frame endpoints reject this game. Renown comes from the server. Guests use a separate browser practice save with no leaderboard credit.

To edit the game, clone its private repo beside the hub. Use Node 24 and run `npm ci && npm test && npm run build` there. Copy reviewed world.ts to spacetimedb/src/ember.ts when changing game rules. Keep persisted saves backward compatible. After server schema changes regenerate bindings. Push the game, pin its bundle, run hub verification and the isolated database suite, then release the server before Pages. Never publish the local identity fixture. See README.md for commands.

## The lost ferry

The overhead world uses continuous coordinates, directed movement, rolls and jumps. The public numeric position packs x, y, facing and airborne state. Old heroes enter the central square with their pack and vault. Resource keys use a new land namespace. Keep each region’s site order stable. Three trails lead to Willowmere, Coppersong Vale and Frostfell. The beacon is a permanent collective project. Hero finds are private until explicitly traded. Barrels and luggage stay depleted across logouts. Night returns on a twelve-minute cycle.
