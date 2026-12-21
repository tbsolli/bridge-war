# bridge-war

## Bridge Watch · Neon Skyway

[Play Bridge Watch](https://tbsolli.github.io/bridge-war/)

Drag horizontally to move. Your squad fires automatically. New enemies and gates swap sides two or three times per sector without warning. Clear the nearest enemies in your lane to shoot the gate behind them. Stay in the gate’s lane as it reaches the squad to collect it. Gold gates lend the entire squad a pulse rifle or rocket launcher for the rest of the sector. Charge the gate to increase special-shot frequency. Additions last for the run. Violet multipliers last for one sector and cap at ×2.

## Running the skyway

Swipe up or press Space to jump. A sector builds to 65%, peaks through 92%, then opens a clear runway to the Sector Firewall. Dodge white-core hazards or jump over them to collect turquoise Data Shards. Pass close without contact for a Slipstream Graze. Losing soldiers resets the combo.

Tap **Overclock** or press E when charged during peak. The three-second phase shield lets you smash laser glass and holo-crates for shards. Drag into either firewall portal to stack its mod for the run.

Pause to check three rotating contracts, cycle unlocked trail, visor and badge sets, or toggle the debug HUD with **Debug** or D. Shards and cosmetics are stored on this device. Data Shards count toward contracts. The armory uses gold coins.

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
