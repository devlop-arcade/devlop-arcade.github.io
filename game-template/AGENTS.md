# Working on game-template

Read the hub AGENTS.md and docs/sdk.md in the sibling devlop-arcade.github.io checkout before integration. This repo owns gameplay, original art and scoped CSS. Use npm ci and npm run dev here for standalone play. Run npm run build before committing.

Export mount(root, arcade) from game.js, return a cleanup function, and tolerate a missing SDK. Keep the SVG exports hero, cover and icon in art.js. Replace the example gear with a unique themed icon. Reuse kit/theme.css and kit/pixels.js. The hub owns the kit and supplies it at runtime. Refresh the standalone snapshot from the hub with npm run sync:kit -- game-template.

Never access account tokens, database credentials, private fields or device subscriptions. Render player names as text. Broadcast only numeric public game state. Watchers must have no controls. Make the game work on phones and support keyboard controls. Check two players and a spectator before declaring multiplayer support. Set maxPlayers to 1 until Join works.

Publish changes to this game's repo first. Use the hub's pin command only for reviewed commits. When a repository is missing, provide a prefilled GitHub creation link for the exact org and slug.
