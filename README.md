# Bridge Watch · Neon Skyway

**Build your squad. Break the firewall. Rule the skyline.**

A mobile-first arcade shooter with automatic fire, shifting lanes and an evolving Skyline HQ.

**[▶ Play in browser](https://tbsolli.github.io/bridge-war/)** · [How to play](#running-the-skyway) · [Development](#development) · [Plan](PLAN.md) · [All projects](https://tbsolli.github.io/)

## The first run

| Move | Collect | Upgrade |
| --- | --- | --- |
| Drag sideways to steer through the sector | Claim gates, weapons and Data Shards | Build permanent HQ upgrades and choose new weapons |

Drag horizontally to move. Your squad fires automatically. New enemies and gates swap sides two or three times per sector without warning. Clear the nearest enemies in your lane to shoot the gate behind them. Stay in the gate’s lane as it reaches the squad to collect it. Gold gates lend the entire squad a pulse rifle or rocket launcher for the rest of the sector. Charge the gate to increase special-shot frequency. Additions last for the run. Violet multipliers last for one sector and cap at ×2.

## Running the skyway

A sector builds to 65%, peaks through 92%, then opens a clear runway to the Sector Firewall. Drag sideways to collect turquoise Data Shards on the road. Claim gates to build a combo. Losing soldiers resets the combo.

Tap **Overclock** or press E when charged during peak. Watch the opposite lane after the weapon and squad gates. Two more groups attack that lane during each boss fight. Armored guards with white helmet stripes have triple HP and cost two soldiers if they get through. The three-second phase shield blocks infantry, halves brute damage rounded up and doubles shard pickups. Drag into either firewall portal to stack its mod for the run.

Pause to check three rotating contracts, cycle unlocked trail, visor and badge sets, or toggle the debug HUD with **Debug** or D. Shards and cosmetics are stored on this device. Data Shards count toward contracts. The armory uses gold coins.

## Skyline HQ

Tap **HQ** at the bottom left. Collect eight turquoise Data Shards to build your Foundry and unlock the minigun. Each floor raises HQ level. Build the laser lab at HQ 1 and the lightning tower at HQ 3. All three buildings and weapons have five levels. Gold weapon gates boost HQ guns for the current sector.

Use **Back** to keep your active run. **New Run** starts over with your selected weapon. Open **Achievements** to claim gold for the armory. Building progress, shard balance and claimed achievements stay in this browser on this device.

## Development

Use Node.js 24 and a WebGL 2 browser.

- Install dependencies with `npm ci`.
- Start Vite with `npm run dev`.
- Run the simulation tests with `npm test`.
- Run `npm run browser` with Vite on port 5173 and Chromium at /usr/bin/chromium.
- Build the static site with `npm run build`. Deploy the contents of `dist/` under /bridge-war/.

See [PLAN.md](PLAN.md) for the gameplay rules and balance checks.

## Controls and feedback

Touch the bridge to enable synthesized sound, then drag to switch lanes. Pause to see your best sector or toggle sound and vibration. The browser stores these settings and your record locally. Vibration depends on device support. Reduced-motion mode disables camera shake and gate pops.

## Publishing

Every push to main runs the simulation tests and production build, then uploads the Pages artifact. The active Pages source is the gh-pages branch. Publish the contents of dist/ at its root after testing.

For automatic deployment from main, a repository administrator must select GitHub Actions in Settings → Pages and allow main under Settings → Environments → github-pages → Deployment branches. Set the repository Actions variable BRIDGE_PAGES_ACTIONS to true after those permissions are in place. Run the workflow manually once to verify the change.

## Updating an open tab

Pause and tap **Update game**. A newer build starts a fresh run in the same tab. The best sector and preferences stay on the device. If the current build is already installed or the network check fails, resume the paused run. Returning to play cancels a pending check.

## Armory

Tap the gold coin counter or choose Armory while paused. Earn coins from kills and spend them on recruits, starting fire rate, the pulse rifle or the rocket launcher. Weapons unlock permanently and switching is free. Purchases and equipment changes activate at the next run, after defeat or a page reload. Progress is stored in the current browser on this device.

## Chain reactions

Look for orange helmets marked with an exclamation point. Take down a pair in one volley to power up your next three enemy volleys. Each gold diamond represents one remaining boosted volley. Gate shots preserve the boost. Special pulse shots can arc to a nearby tank, and rockets damage the group around the first target.
