# Working on Bridge Watch

Read [PLAN.md](PLAN.md) before changing gameplay. It defines the rules and milestone order. The expanded first playable milestone combines the original milestones 1–5 and initial performance checks.

## Implementation workflow

- Follow milestones in sequence. For each milestone, run its exit checks and record the results before relying on it in later work.
- Keep timing, movement, combat and rewards in a deterministic simulation that can run without graphics. Feed it tick-indexed input. Centralize tuning values and derive UI previews from the same rules.
- Keep the exact squad count authoritative. Pool at most 40 visible blue soldiers. Bound work by visible slots and live targets even for very large counts.
- Preserve the event order in PLAN.md. Test simultaneous events, touch cancellation, pause and restart. Verify that frame rate and cosmetic effects cannot change combat.
- Keep bridge coordinates independent of screen projection. Check portrait safe areas, thumb clearance, lane feedback and numeric labels on narrow and tall screens.
- Use original or appropriately licensed art and audio. Record asset provenance.
- When tooling exists, document working setup, run and test commands here. Report checks actually run and any unverified device behavior. Update PLAN.md and matching tests together when rules change.

## Local development

Use Node 24 and npm. Run `npm ci` to install the locked dependencies and `npm run dev` for the Vite server. Use a WebGL 2 browser. Run `npm run build` for the TypeScript check and production bundle, and `npm test` for simulation tests. With the dev server on port 5173 and Chromium installed at /usr/bin/chromium, run `npm run browser` for touch, restart and draw-call checks.

The game rules live in src/game.ts. Browser input and the HUD live in src/main.ts. All geometry, shaders and effects are original procedural work in src/view.ts. The HUD uses CSS and inline SVG. No external art, fonts or audio are required.

The sound effects in src/feedback.ts are synthesized locally with Web Audio oscillators. The animated boots, brute armor, muzzle flashes, bridge details and water shader are original procedural additions. The browser test uses Playwright's virtual clock. Set GAME_URL to test on a different local Vite port.

Keep inventory, prices and weapon modifiers in src/progression.ts. The pause menu and local persistence adapter live in src/armory.ts. The rocket, smoke trail, pulse effects, coin icon and weapon sounds are original procedural assets.

Combat overlays and pooled coin animations live in src/feel.ts. The chord sequence, shockwave and overlays are original procedural work. Keep streaks cosmetic and respect reduced motion.

Tank armor, blast rings, fireballs, pulse arcs and chain tones are original procedural assets. Damage is resolved in src/game.ts independently of visual sequencing. Chain reactions and cosmetic KO streaks are separate systems.

The pulse and launcher attachments are original procedural geometry in src/view.ts. Game.enemyX and Game.gateX describe new spawns. Use stored x coordinates for existing objects and Game.aimGate and Game.frontEnemy for targeting.

The distance-based sector director, movement limits and ground shard patterns live in src/StageCrescendoDirector.ts. Keep portal pairs, mod math, contracts and the save codec pure in src/cyber.ts. src/main.ts owns the local skyway storage adapter. The city shader, service towers, shards, trails, portal geometry, synthesized bass pattern and pickup tones are original procedural assets. Press D or use Pause → Debug to inspect live director values.

Skyline HQ and its original procedural SVG skyline live in src/base.ts. Building costs, permanent weapon tuning and achievement rewards live in src/progression.ts. The multi-barrel gun, prism, lightning coils, critical-hit UI, beam effects and synthesized weapon tones are original procedural work. Keep price history and achievement order compatible with existing local profiles. The browser test also covers construction, claim persistence and new runs.

Armor, reinforcement timing and brute pressure live in src/StageCrescendoDirector.ts. The guard plates, helmet stripes and visors in src/view.ts are original procedural geometry rendered in one instanced pass.
