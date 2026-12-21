# Bridge Watch

Survive consecutive 120-unit sectors on a cyberpunk skyway. The squad auto-fires into its current lane. Choose between clearing red patrols, charging upgrade gates and jumping into Data Shard arcs. Legacy wave references below describe a sector. Earlier milestone reports record the version tested at the time.

## Screen and controls

- Frame a two-lane skyway over a moving city from a slightly angled top-down camera. Keep both rails visible, with the far end at the top and the blue squad near the bottom. Reserve space below the squad for the thumb.
- Use bridge coordinates before perspective projection. Across the deck, x runs from 0 to 1. Start centered on the enemy lane. The left lane owns x below 0.5 and the right owns the rest. Highlight the active lane and show the firing line.
- Capture the first touch anywhere on the playfield. Move by horizontal drag distance divided by projected deck width at the squad line. Clamp the center to 0.1–0.9. An upward swipe of 9% of viewport width requests one jump per touch. Ignore extra fingers. Release or cancel holds position. Auto-fire continues without touch.
- Show sector, distance percentage and true squad size above the playfield. Give red enemies distinct silhouettes, giant brutes a floating HP bar with live integer HP (initially **321**), and blue gates a reward label and charge meter. Keep labels upright and legible over effects.

## Lane rotation and weapon gates

Opening enemy sides repeat in the order L, R, R, L, R, L, L, R. Within every wave, swap the spawn sides of enemies and gates without a warning. Repeat three schedules in order, switching at distances 22 and 44, then 22 and 66, then 22, 44 and 66. New gates spawn opposite new enemies. Objects already on the bridge stay in their original lane. Keep the squad where the player left it across waves. Each restart after defeat mirrors the opening layout and centers the new squad on the enemies.

A gold gate equips the entire squad until wave end. A service rifle squad sees pulse on odd waves and rockets on even waves. Other squads see the alternative special weapon. Tiers I, II and III trigger a pulse every 5, 4 or 3 combat volleys or a rocket every 8, 7 or 6. Reset cadence on equip and restore the run's starting weapon at rollover. Purchases and inventory are unaffected.

## Distance and tension

StageCrescendoDirector is pure. Index sectors from 1, sample normalized progress from local distance divided by 120, and advance by speed / 60 each active tick. The simulation clock only paces actions and effects. Pause on backgrounding. Cross each spawn marker exactly once. Base speed starts at 3.5 and density at 1. Both compound by 10% up to 4.66 and 1.34. The first 15% stays below the last peak. Unlock raised, wide, deep, then reversed chain patterns cumulatively. Cycle Rain-slick Slate, Amber Foundry, Ultraviolet Transit and Dawn Rooftop.

| Distance | Phase | Pattern |
| --- | --- | --- |
| 0–78 | Build | Speed climbs to 118%. Single-lane obstacles start at 17. Five advanced ranks plus pairs at 0, 7, 14 and then from 18 to below 71 every 4.6 / density units. Every fourth pair starting with pair five carries explosive tanks. |
| 78–110.4 | Peak | Climb to 130%. Brute at 78. Alternate chained obstacles from 81 with at least eight units of spacing. Overclock available. |
| 110.4–120 | Breather | Clear runway. Smoothly ease to 96%. Three bonus pickups worth five coins each. Choose the illuminated portal by lane. |

Upgrade gates travel 20 units. Spawn small, large, rate and multiplier at distances 0, 22, 44 and 66. The first starts 40% down the route. The weapon starts one third down at 14. Carry permanent units, fire rate, run mods and unused charge through the Sector Firewall. Expire temporary soldiers and borrowed weapons. Defeat at zero resets the run after 60 ticks.

## Runner safety

Slide at 2.94 deck widths per second with a 0.1 s lane cooldown. The hitbox half-width is 0.085 deck widths and half-depth is 0.24 world units. The parabolic jump lasts 0.75 s, peaks at 1.85 and requires 0.25 s recovery before mods. Validate the full contact window at the slowest approach and the separation, lead and recovery at the fastest approach with two ticks of padding. Recheck the player's position, cooldown, remaining jump lock and current recovery at spawn twelve units ahead. Reject invalid chunks. Drones stay inside the validated envelope. A collision costs two soldiers or three at peak. Enemy breaches remain a separate shooting challenge.

## Neon Skyway rewards

- Take the upper arc for three optional airborne shards per hazard. Slipstream Graze awards a combo once a laser, security drone or hover-barrier clears the outer hitbox without a collision. Freeze two ticks. Loss resets the combo. The separate KO streak stays cosmetic.
- Charge 14 points per base shard, including three from a graze. At 100 tap Overclock during peak to phase through attacks for up to three seconds. Intersect laser glass or paired holo-crates during the burst for five base shards. End the shield on the clear runway.
- Each portal offers one deterministic stack. Mag-Coil extends pull, Ghost-Frame increases graze range and shard bonuses, Capacitor accelerates charge and Shock-Boot reduces recovery to at least 0.1 s. Reset stacks on defeat.
- Three rotating sector contracts award local trail, visor and badge sets. Keep earned cosmetics, equipment and Data Shards in bridge.skyway.v1. Reset partial contract progress at sector boundaries. Keep store purchases separate.
- Use distance to scroll the city and tension to adjust lighting, music tempo and low-pass cutoff. Keep opaque hazard cores above background lighting. No bloom.

## Fire and collisions

1. Simulate at 60 fixed ticks per second. Apply input, spawn scheduled objects, advance positions, resolve due volleys, resolve gate crossings, then resolve enemy crossings, shard pickups, barriers, bonus coins and net losses. Check defeat before advancing the wave. Use stable spawn order for distance ties.
2. Fire immediately on run start, then accumulate fractional volleys at the current rate. Each volley sends one instant forward shot per true soldier into the active lane. Treat each lane as one collision strip. Tracers are cosmetic. Switching lanes preserves firing progress.
3. If an enemy leads the selected lane, spend direct damage in that lane nearest first, one HP per shot. Each shot stops on impact. Assign remaining shots to the next living target, discarding unused damage. Remove kills immediately. Enemies march independently without blocking each other.
4. If a gate leads the selected lane or ties the front enemy, all shots charge that gate. Empty volleys and gate shots do not advance weapon cadence. A full gate absorbs excess shots. A volley never hits both lanes.
5. Detect a crossing when the leading edge moves from above to at or below the squad line, even if it skips over the line. Claim a gate once if the center is in that specific gate’s lane that tick, otherwise discard it. Sweeping into the gate lane during the final half unit of gate overlap also claims it immediately. A last-tick shot can upgrade the claim. New soldiers fire starting with the next volley.
6. The squad defends the whole bridge. Each surviving regular crossing costs one soldier regardless of lane. A brute crossing costs one soldier per 10 remaining HP, rounded up. Remove each crossing enemy once and clamp losses at zero. A killing volley on the crossing tick prevents damage.

## Gate progression

Each gate starts at tier 0. Snapshot squad size N at spawn. Each additional tier costs 4N hits, cumulative, with two upgrades maximum. Show the current reward and progress toward the next tier. Shooting alone grants nothing.

| Gate | Tier 0 | Tier 1 | Tier 2 |
| --- | --- | --- | --- |
| Small | +1 | +2 | +3 |
| Large | +2 | +4 | +6 |
| Multiplier | ×1.5 | ×1.75 | ×2 |
| Fire rate | +0.5/s | +1/s | +1.5/s |

Additive gates grant permanent soldiers. Multiplier gates have a violet edge and a THIS SECTOR tag. They grant temporary soldiers until the sector rollover. Tint the squad counter while any remain. Use the strongest claimed multiplier this wave, capped at ×2. On an upgrade grant only the difference between the new and old multiplied permanent counts, rounding both down. Equal or weaker claims grant nothing. Breaches remove temporary soldiers first. Expire only the remaining bonus at rollover and reset the multiplier to ×1. Both groups contribute full damage. Fire rate stacks to 10 volleys/s for the run. Show MAX at the limit.

## Squad representation

Store the exact nonnegative integer count independently of rendering. Use overflow-safe arithmetic. Render exactly min(count, 40) blue soldiers in a centered formation of up to five rows of eight. Fill from the front, using up to eight columns based on the square root of 1.6 times the visible count, rounded up. Center partial rows. Pool and reuse the 40 slots. Keep the same movement bounds, aim and crossing line at every size.

Batch damage and gate hits mathematically. Never allocate one projectile or run one update per logical soldier. At 41 soldiers, show 40 models and 41 on the counter. A ×2 claim gives 82 shots per volley and still 40 models. Losing 43 then leaves 39 models and 39 shots.

## Difficulty

For wave N let k = N − 1. Estimate pre-multiplier DPS D = (8 + 6N) × min(10, 4 + N). This assumes tier 1 on both additive gates and the fire-rate gate each wave, with no losses. The benchmark is independent of actual upgrades. Boss pressure rises by 19 percentage points per wave up to 235%. Scale the HP budget of a pair of dense ranks by I, the baseline interval in milliseconds, equal to floor(1000 × min(1, 4.6 / (baseline speed × baseline density))). This limits baseline damage demand to 110% of benchmark DPS before the intra-sector climb. Use chain reactions and weapon specials to recover firing time. Keep gate distances fixed.

| Parameter | Rule | Wave 1 | Wave 5 |
| --- | --- | --- | --- |
| Reds per row | min(12, 5 + floor(k/2)) | 5 | 7 |
| HP per red | min(ceil(4 × 1.5^k), floor(D × I × min(110,80+4k) / (200000 × row width))) | 4 | 17 |
| Regular travel distance | 19 | 19 | 19 |
| Brute HP | ceil(321 × D × min(235,100+19k) / 7000) | 321 | 2761 |
| Brute travel distance | 31 | 31 | 31 |

Spread each row across the enemy lane. Resolve crossings on the first tick that reaches the line. Track breaches, gate tiers, squad size and brute kill time by wave. Compare staying left, staying right and alternating lanes. Tune for a survivable first wave with deliberate switching and increasing pressure in later waves. Check for runaway multiplier growth over extended runs.

## Milestone order

| Order | Deliverable | Exit check |
| --- | --- | --- |
| 1 | Portrait bridge, camera and drag | Both lanes reachable with one thumb on short and tall phones |
| 2 | Fixed clock, squad model, formation and auto-fire | Counts 0, 1, 39, 40, 41 and 1,000 obey the cap and damage rules |
| 3 | Enemy rows, crossings, defeat and restart | Crossing kills, off-lane breaches and simultaneous losses resolve once |
| 4 | Conveyor, charge meters and rewards | Each tier, missed gates, exact divider and last-tick claims pass |
| 5 | Brute, full wave schedule and scaling | Verify 321 HP, arrival near 109, rollover at 120 and wave 5 values |
| 6 | Mobile polish, profiling and balance | Replay identical input at 30 and 60 render FPS with matching outcomes, inspect readability and compare ten-wave strategy runs |

## Historical checks

The following checks predate the distance-based skyway.

## Expanded Milestone 1 verification

The playable build combines the first five steps and an initial rendering check. Automated checks cover the following areas.

- Chromium touch emulation at 396 × 880 and 360 × 600 verified dragging, cancellation, portrait sizing, gate charging, collection, defeat, restart and pause.
- Simulation tests cover the formation cap, exact damage above the safe integer range, simultaneous collisions, gate tiers, sweep contact, boss timing and wave scaling.
- A synthetic frame with 300 enemies, 40 blue soldiers and 80 projectile mesh instances used eight draw calls in headless Chromium. Measure sustained frame rates and safe-area handling on physical phones before claiming 60 FPS.
- Replaying identical inputs in one- and two-tick groups gave identical results. Staying right failed in wave 1. Staying left failed in wave 2. Moving right for the final 1.2 seconds before every gate reached wave 11 with 875,880 soldiers. That baseline preceded the economy changes.

## Economy regression checks

The same switching replay with wave-only multipliers and DPS-based bosses failed during wave 8 with the old exponential regular HP curve. After the dense-rank health limit, both frame groupings reached wave 11 with 89 permanent soldiers. Staying left and staying right still failed in waves 2 and 1 respectively. Tests cover repeat claims, bonus expiry, losses, large integer counts, and the DPS formulas through 100 waves.

## Milestone 2 — combat feedback and presentation

The simulation emits impact events without changing its damage calculations. Camera shake is limited to breaches and brute defeats. Pause controls save sound and vibration preferences alongside the highest wave reached. The game remains playable without audio, vibration or persistent storage.

The production build and 11 simulation tests passed, including an identical full wave with and without event consumption. Chromium checked the +3 and ×2 gates, 321 HP brute, touch cancellation, pause settings and restart. The 340-unit stress frame used nine draw calls with 80 projectile instances. The virtual clock does not measure device FPS. Test actual vibration, sound levels, thermal performance and safe areas on phones.

## Pause menu updates

A production build carries a release ID derived from the HTML and Vite asset names. Check the published HTML without using the HTTP cache. Only navigate on a different valid release. Preserve local preferences and the best wave across updates. The active run restarts on a version change. Resume cancels a pending request.
Chromium verified same-version checks, a simulated HTTP 503, navigation from a stale tab and preservation of the sound preference. All 11 simulation tests passed.

## Milestone 3 — armory and progression

Award one coin for a regular kill or 40 for a brute. Breaches earn nothing. Coins and purchases persist in local browser storage. Opening the wallet or the pause menu stops combat. Apply the selected loadout at run creation, including the automatic restart after defeat. Wave transitions preserve the active loadout.

- Recruits cost 80, 220 and 480 coins. Each adds one starting soldier, up to 11.
- Rapid fire costs 150 and 420 coins. Each level adds half a starting volley per second, up to five. The in-run limit remains ten.
- The service rifle is free. The pulse rifle costs 320 and adds half the squad damage, rounded down, every fifth enemy-lane volley. The rocket launcher costs 650 and doubles every eighth enemy-lane volley. Equip one weapon at a time. Gate-lane volleys cannot trigger or advance specials.
- Across ten waves with identical switching, the starting loadout retained 89 soldiers and both fully upgraded loadouts retained 95. All 15 simulation tests and the production build passed. Chromium verified purchase, affordability, pause, persistent squad size after a version change and 340 units with nine draw calls. Device performance and audio remain unverified.

## Combat feedback pass

Prioritize the moment-to-moment feel of shooting, collecting gates and beating a brute. A streak begins displaying at five regular kills with gaps of at most one second of simulation time. The bar shows the remaining interval. Streaks are cosmetic and never change rewards, shots, damage or enemy timing. Gate bars show cumulative progress through both tiers. Claims report actual gains after caps and rounding.

The build and 17 simulation tests passed. Chromium verified the +3 claim, the streak display, the ×2 claim from eight soldiers, the 40-coin brute victory and the purchase and reload path. The 340-unit test frame used nine draw calls. Check the mix, vibration, responsiveness and sustained frame rate on real phones.

## Chain reactions

The opening formation and the paired ranks at the original 6, 10 and 14 second marks each contain two orange explosive soldiers. A kill detonates the tank immediately. Breaches never detonate. Resolve adjacent explosions in queue order before assigning remaining damage, marking kills before splash to prevent duplicate rewards. Distances use a 10-unit deck width and 19-unit travel path.

- Tanks eliminate regular enemies within 1.35 units. Bosses, the squad and gates ignore splash.
- Before direct damage, a special pulse ignites the nearest tank within 3 units of the first target. A special rocket splashes other soldiers within 1.85 units of that target for half max HP rounded up and ignites tanks.
- Two or more tank detonations in one volley refresh three overdrive charges. Each adds floor(count / 4) damage to a subsequent enemy-lane volley with a target. Empty volleys and gate shots preserve charges. Clear charges on rollover and restart. KO streaks remain cosmetic.

All 21 simulation tests and the build passed. Chromium verified the orange pair, CHAIN ×2, bonus indicator, pulse arcs and two blast rings, boss defeat, store, pause, touch cancellation, restart and update. The regular crowd benchmark remains nine draw calls for 340 units, separate from the effects check. Ten-wave switching runs retained 89 soldiers with standard gear and 95 with either fully upgraded loadout. Physical phone performance, sound and vibration remain unverified.

## Lane rotation and difficulty checks

Before mid-wave switches, all 26 simulation tests and the production build passed. Chromium verified mirrored touch controls, a gold weapon pickup, the pulse indicator, boss defeat and the next lane preview. Returning to defend between the last two gates saved a run that failed when camping on the gate side. The 340-unit scene used nine draw calls. Physical phone performance remains unverified.

## Mid-wave switch verification

The build and 28 simulation tests passed. The 24-wave schedule check covers at least two changes in each wave. Mixed-lane tests verify direct fire, charge and pickup. One- and two-tick replays agreed through defeat in wave 9 with starter gear. Fully upgraded runs reached wave 11 with 98 soldiers. Chromium touch emulation at 396 × 880 and 360 × 600 verified restart, pause, gate pickups, mid-wave switching, boss defeat, no side announcement and nine draw calls for 340 units. Physical phones remain untested.

## Neon Skyway verification

Production build and 38 simulation tests passed. Fixed-step replays matched at one and two ticks per frame, with a switching starter reaching sector 8 and either fixed lane failing in sector 1. Both upgraded weapon runs reached sector 11 with timed shields. Jump clearance passed through twelve sectors in both orientations, including capped speeds. Baselines and modifier order passed through sector 60. Tests cover invalid chunks, cooldown and landing margins, actual four-crate bursts in every applicable sector of the first twelve, portal stacking, clean peaks, loadout persistence and reset.

Chromium touch emulation at 396 × 880 and 360 × 600 checked restart, pause, cancellation, jump pickup, boss HP, peak Overclock activation, the firewall, Capacitor in sector 2, debug toggling, armory and update. The stress scene used nine draw calls for 340 units. The speed caps have simulation coverage only. Physical phone playability, sound mix, vibration, thermal performance and sustained FPS still require device testing.
