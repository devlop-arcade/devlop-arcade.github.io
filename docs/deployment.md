# Release an approved build

Run setup in a clean clone and verify. Pull requests run the build without publishing. For public games the workflow clones without credentials. For a private game the main dispatch can use the read-only GAMES_READ_TOKEN secret. Do not expose secrets to fork workflows.

After authorization, publish any changed server schema or registry limits using the non-destructive command in README.md. Check the migration plan. Dispatch Approved arcade release on main. Both the hub and all approved games go into the same Pages artifact. Check the deployment job, /callback/, /whack-a-mole/, new game routes and offline behavior. A previously installed app can keep the older service worker until all old windows close.

To roll back a game, restore a previously reviewed registry SHA and dispatch again. Preserve the database. Deploy a compatible server version before removing support for any active clients.
