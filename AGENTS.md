# Start here

This is the primary repo for Devlop Arcade. Give a new agent this repo and the task. Keep sibling game checkouts in the same parent directory. Read the target game's AGENTS.md before editing it. Inspect Git status and remotes in each checkout and preserve other people's work. Never change unrelated repos.

## First run

1. Use Node 24, npm, Git, and Python 3. From the hub run `npm run setup` to clone missing approved games at their exact commits and install dependencies. For entries with a bundle hash, setup verifies the compiled copy. To edit a bundled game, clone its private repo next to this checkout, for example `git clone https://github.com/devlop-arcade/spark-tap.git ../spark-tap`. Never edit bundles by hand. Existing game checkouts stay on their current branch. An organization GitHub app may need permission for new private repos.
2. Run `npm run dev` for the integrated arcade. The default development environment supports guest play. Run `npm run dev` in one game's repo for standalone play. Use separate ports for simultaneous work.
3. Inspect [games.json](games.json). Each enabled entry maps an exact GitHub repository to a sibling directory, route, artwork and score and player limits. For example, the Whack-a-Mole source lives at ../whack-a-mole and https://github.com/devlop-arcade/whack-a-mole. New clones start at a detached pin. Create a branch before editing. Inspect newer commits before choosing the starting point.
4. Read [architecture](docs/architecture.md), [creating games](docs/creating-games.md), [SDK](docs/sdk.md) and [deployment](docs/deployment.md) as appropriate.

## Where to work

- Game mechanics, artwork, accessibility and hit detection belong in the individual game. Scope CSS. All games need a unique icon and the shared dark steampunk pixel design.
- Hub navigation, family profiles, session, leaderboards, Watch and Join, shared art and controls, the PWA and deployment belong here. Prefer the existing kit and SDK. Update source kit files here and refresh game snapshots deliberately.
- New game work starts with `npm run new:game -- slug "Game Name"`. Review the generated sibling repo. The draft stays out of production. Never publish a template as an approved game.
- **Whenever the user needs to create a repo, give a clickable, prefilled GitHub link** using https://github.com/new?owner=devlop-arcade&name=SLUG&visibility=private with SLUG replaced. The generator prints it. Confirm the intended visibility before public release. Request an empty repository without a README, license or .gitignore. If creation is blocked, keep working locally.
- Changes to the server must preserve data and authorization. Nicknames, active games, scores and spectator gameplay are public. Parent links, identity, contact information, device subscriptions and login tokens are private. Never put secrets in game code, Git, URLs, screenshots or build output.

## Finish

Push a reviewed game commit first, then `npm run pin -- slug` in the hub. Existing bundled games regenerate their browser files automatically. Review the compiled output and intended games.json changes and merge pins from other agents without losing them. Never reset someone else's checkout to a pin. Validate a release in a clean sibling workspace.

Run `npx playwright install chromium` once or set CHROMIUM to a local executable. Run `npm run verify` for registry, SDK, type, push, build and browser checks. Run the isolated database suite from README.md for profile, presence, scoring and multiplayer changes. Check desktop and phone, fresh navigation, reload, offline claims and cleanup. For this arcade, deploy completed changes and verify production. Push game changes first and update their hub pins. Push the hub to main to trigger the Pages release, monitor it through deployment and check the live routes. Follow docs/deployment.md for any required server changes. Report repo links and tested commits, what went live, and any simulated or missing verification.

For Emberdeep, read [the persistent world guide](docs/emberdeep.md). Match the game world.ts and server spacetimedb/src/ember.ts and run both test suites.

See [SmackTown](docs/smack-town.md) for the server simulation, presence lobbies and lifetime PvP kills.
