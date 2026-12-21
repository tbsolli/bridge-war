# Bridge Watch

Survive consecutive 120-unit sectors on a cyberpunk skyway. The squad auto-fires into its current lane. Choose between clearing red patrols, charging upgrade gates and collecting Data Shards on the deck. Legacy wave references below describe a sector. Earlier milestone reports record the version tested at the time.

## Screen and controls

- Frame a two-lane skyway over a moving city from a slightly angled top-down camera. Keep both rails visible, with the far end at the top and the blue squad near the bottom. Reserve space below the squad for the thumb.
- Use bridge coordinates before perspective projection. Across the deck, x runs from 0 to 1. Start centered on the enemy lane. The left lane owns x below 0.5 and the right owns the rest. Highlight the active lane and show the firing line.
- Capture the first touch anywhere on the playfield. Move by horizontal drag distance divided by projected deck width at the squad line. Clamp the center to 0.1–0.9. Ignore vertical motion and extra fingers. Release or cancel holds position. Auto-fire continues without touch.
- Show sector, distance percentage and true squad size above the playfield. Give red enemies distinct silhouettes, giant brutes a floating HP bar with live integer HP (initially **321**), and blue gates a reward label and charge meter. Keep labels upright and legible over effects.

## Lane rotation and weapon gates

Opening enemy sides repeat in the order L, R, R, L, R, L, L, R. Within every wave, swap the spawn sides of enemies and gates without a warning. Repeat three schedules in order, switching at distances 22 and 44, then 22 and 66, then 22, 44 and 66. New gates spawn opposite new enemies. Objects already on the bridge stay in their original lane. Keep the squad where the player left it across waves. Each restart after defeat mirrors the opening layout and centers the new squad on the enemies.

A gold gate equips the entire squad until wave end. A service rifle squad sees pulse on odd waves and rockets on even waves. Other squads see the alternative special weapon. Tiers I, II and III trigger a pulse every 5, 4 or 3 combat volleys or a rocket every 8, 7 or 6. Reset cadence on equip and restore the run's starting weapon at rollover. Purchases and inventory are unaffected.

## Distance and tension

StageCrescendoDirector is pure. Index sectors from 1, sample normalized progress from local distance divided by 120, and advance by speed / 60 each active tick. The simulation clock only paces actions and effects. Pause on backgrounding. Cross each spawn marker exactly once. Base speed starts at 2.98 and density at 1. Both compound by 10% up to 3.96 and 1.34. The first 15% stays below the last peak. Cycle Rain-slick Slate, Amber Foundry, Ultraviolet Transit and Dawn Rooftop.

| Distance | Phase | Pattern |
| --- | --- | --- |
| 0–78 | Build | Speed climbs to 118%. Ground shards start at 17. Five advanced ranks plus pairs at 0, 7, 14 and then from 18 to below 71 every 4.6 / density units. Every fourth pair starting with pair five carries explosive tanks. From pair four, two guards join every other front rank in sectors one through three and every front rank thereafter. Extra pairs with guards attack the opposite lane at 29 and 51. A pair with guards escorts the brute at 74. |
| 78–110.4 | Peak | Climb to 130%. Brute at 78. A pair attacks the opposite lane at 79 and another at 87 in every sector. These pairs include two guards from sector two. Alternate shard lines from 81. Overclock available. |
| 110.4–120 | Breather | Clear runway. Smoothly ease to 96%. Three bonus pickups worth five coins each. Choose the illuminated portal by lane. |

Upgrade gates travel 20 units. Spawn small, large, rate and multiplier at distances 0, 22, 44 and 66. The first starts 40% down the route. The weapon starts one third down at 14. Carry permanent units, fire rate, run mods and unused charge through the Sector Firewall. Expire temporary soldiers and borrowed weapons. Defeat at zero resets the run after 60 ticks.

## Horizontal movement and rewards

Slide at 2.94 deck widths per second with a six-tick lane cooldown. Only enemy breaches cost soldiers. The deck has no jump action or damaging obstacles.

- Optional three-shard lines alternate sides at distances 17, 33, 49, 63, 81, 91, 100 and 108. The center shard is flanked by two others 0.8 units away. Collect by horizontal proximity. Claiming gates increases the shard combo. Losing soldiers resets it.
- Charge 14 points per base shard. At 100 tap Overclock during peak for up to three seconds of infantry protection, half brute damage rounded up and double shard pickups. End the shield on the clear runway.
- Each portal offers one deterministic stack. Mag-Coil extends pull, Ghost-Frame increases shard bonuses, Capacitor accelerates charge and Shock-Boot reduces the lane cooldown by one tick per stack down to one tick. Reset stacks on defeat.
- Contracts rotate between collecting shards, gate claims, maintaining a combo through peak, max-tier gates, tank detonations and Overclock activation. Retain the original save IDs for unlocked cosmetics.
- Three rotating sector contracts award local trail, visor and badge sets. Keep earned cosmetics, equipment and Data Shards in bridge.skyway.v1. Reset partial contract progress at sector boundaries. Keep store purchases separate.
- Use distance to scroll the city and tension to adjust lighting, music tempo and low-pass cutoff. No bloom.

## Fire and collisions

1. Simulate at 60 fixed ticks per second. Apply input, spawn scheduled objects, advance positions, resolve due volleys, resolve gate crossings, then resolve enemy crossings, shard pickups, bonus coins and net losses. Check defeat before advancing the wave. Use stable spawn order for distance ties.
2. Fire immediately on run start, then accumulate fractional volleys at the current rate. Each volley sends one instant forward shot per true soldier into the active lane. Treat each lane as one collision strip. Tracers are cosmetic. Switching lanes preserves firing progress.
3. If an enemy leads the selected lane, spend direct damage in that lane nearest first, one HP per shot. Each shot stops on impact. Assign remaining shots to the next living target, discarding unused damage. Remove kills immediately. Enemies march independently without blocking each other.
4. If a gate leads the selected lane or ties the front enemy, all shots charge that gate. Empty volleys and gate shots do not advance weapon cadence. A full gate absorbs excess shots. A volley never hits both lanes.
5. Detect a crossing when the leading edge moves from above to at or below the squad line, even if it skips over the line. Claim a gate once if the center is in that specific gate’s lane that tick, otherwise discard it. Sweeping into the gate lane during the final half unit of gate overlap also claims it immediately. A last-tick shot can upgrade the claim. New soldiers fire starting with the next volley.
6. The squad defends the whole bridge. Each surviving regular crossing costs one soldier regardless of lane. Armored guards have triple regular HP and cost two soldiers per crossing. A brute crossing costs one soldier per 10 remaining HP, rounded up. Overclock blocks infantry including guards and changes the brute divisor to 20. Remove each crossing enemy once and clamp losses at zero. A killing volley on the crossing tick prevents damage.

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

For wave N let k = N − 1. Estimate pre-multiplier DPS D = (8 + 6N) × min(10, 4 + N). This assumes tier 1 on both additive gates and the fire-rate gate each wave, with no losses. The benchmark is independent of actual upgrades. Boss pressure rises by 102 percentage points per wave up to 850%. Scale the HP budget of a pair of dense ranks by I, the baseline interval in milliseconds, equal to floor(1000 × min(1, 4.6 / (baseline speed × baseline density))). This limits baseline damage demand to 145% of benchmark DPS before armor, reinforcements and the intra-sector climb. Use chain reactions and weapon specials to recover firing time. Keep gate distances fixed.

| Parameter | Rule | Wave 1 | Wave 5 |
| --- | --- | --- | --- |
| Reds per row | min(12, 5 + floor(k/2)) | 5 | 7 |
| HP per red | min((k + 2)², floor(D × I × min(145,100+10k) / (200000 × row width))) | 4 | 29 |
| Regular travel distance | 19 | 19 | 19 |
| Brute HP | ceil(321 × D × min(850,100+102k) / 7000) | 321 | 7968 |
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

## Horizontal-only skyway verification

The production build and 36 simulation tests passed. Shard-only replays on both sides and at the divider ran without casualties. The switching replay reached sector 8, and both upgraded weapon runs cleared ten sectors. Chromium touch emulation at 396 × 880 and 360 × 600 verified horizontal movement, deck pickups, weapon gates, Overclock, firewall selection, pause, touch cancellation, restart and update. The stress scene drew 340 units in nine calls. Physical devices remain unverified.

## Skyline HQ

Tap HQ or open it from pause. The simulation stays paused while building. A build adds one permanent level to a facility, raises HQ level and selects its gun for the next run. Back retains the current run. New Run deliberately starts over with the selected equipment. Save the profile in bridge.profile.v1. Old profiles retain inventory and gold. Available shards equal the existing lifetime collection in bridge.skyway.v1 less the cumulative cost of built floors, so construction never subtracts from contract progress. Keep historical prices stable.

| Facility | HQ required | Five floor costs in Data Shards | Weapon |
| --- | --- | --- | --- |
| Foundry | 0 | 8, 18, 34, 60, 100 | Minigun |
| Prism lab | 1 | 24, 35, 60, 95, 150 | Laser |
| Storm tower | 3 | 45, 60, 95, 150, 220 | Chain lightning |

For HQ gear only, gold gates boost the equipped weapon by 1–3 for the sector. Every 13 minus rank combat volleys add half the squad's base damage, rounded down. Empty shots and gate hits never advance this cadence. At the sector boundary the temporary boost expires.

- Minigun adds one volley per second per combat volley up to 2 + rank + boost beyond the normal rate. Lose spin on empty or gate targeting. Base fire rate still caps at 10.
- Laser fires every 5 minus boost combat volleys. Chain lightning fires every 6 minus boost. Both strike up to rank + 2 distinct targets in the selected lane before standard damage. Laser pierces in order while lightning jumps to the closest unvisited target within three units. Each strike deals 1 + floor(count × (rank + 1) / 16). Special direct damage adds half for laser or one third for lightning. Resolve explosive kills in the existing queue.
- Tank chains triggered by a special rocket use the rocket radius. Brute defeats stretch visual effects for 320 ms without changing the simulation clock. Respect reduced motion.
- Ten persistent achievements use lifetime kills, bosses, claims, chains, sectors and buildings. Statistics start with this release. Each achievement pays armory coins once on claim. Keep achievement IDs stable in the ordered list.

All 43 simulation tests and the production build passed. Ten-sector maximum-rank replays at one and two ticks per frame matched with 93 survivors for minigun and 95 each for laser and lightning. Chromium checked 396 × 880 and 360 × 600, pause, cancellation, restart, purchases, a single medal payout, update and retained building, weapon and claim state. A separate 390 × 844 test equipped and deployed all three max-rank guns. The 340-unit stress scene retained nine calls. Physical phone performance, vibration and sound mix remain unverified.

## Armored reinforcements and boss pressure

All 46 simulation tests and the production build passed. The fixed lane-switch strategy without Overclock previously cleared 20 sectors with each rank-five HQ weapon and no recruit or rate upgrades. It now falls in sector 9 with minigun, 8 with laser and 6 with lightning. A timed starter run cleared sector one with 14 soldiers. Chromium passed touch, pause, restart, purchase and update checks. The stress scene included 30 guards among 340 units plus 80 bullets in 10 draw calls. Physical phone performance remains unverified.

## Slower travel and earlier two-lane attacks

Sector one lasts 2,144 ticks (35.7 seconds), up from 1,826. Sector five takes 1,614 ticks (26.9 seconds). Movement, firing cadence, gate costs and shield duration stay unchanged. With the same gate-first switching script and no Overclock, the starter now falls in sector 3. Rank-five minigun, laser and lightning fall in sectors 4, 5 and 4 respectively. These are replay comparisons, not limits on player progression.

The build and 47 simulation tests passed, including mirrored attacks, gate timing and deterministic replay. Chromium touch emulation cleared sector one, selected a portal and passed the pause, restart, update and persistence checks. The 340-unit stress scene used 10 draw calls. Physical phone playability and sustained FPS remain unverified.
