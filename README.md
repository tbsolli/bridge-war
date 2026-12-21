# bridge-war

## Bridge Watch

[Play Bridge Watch](https://tbsolli.github.io/bridge-war/)

Drag horizontally to move. Your squad fires automatically. Defend the left lane, then switch right to charge and collect gates. Additions last for the run. Violet multipliers last for one wave and cap at ×2.

## Development

Use Node.js 24 and a WebGL 2 browser.

- Install dependencies with `npm ci`.
- Start Vite with `npm run dev`.
- Run the simulation tests with `npm test`.
- Run `npm run browser` with Vite on port 5173 and Chromium at /usr/bin/chromium.
- Build the static site with `npm run build`. Deploy the contents of `dist/` under /bridge-war/.

See [PLAN.md](PLAN.md) for the gameplay rules and balance checks.

## Controls and feedback

Touch the bridge to enable synthesized sound, then drag to switch lanes. Pause to see your best wave or toggle sound and vibration. The browser stores these settings and your record locally. Vibration depends on device support. Reduced-motion mode disables camera shake and gate pops.
