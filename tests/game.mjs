import { test } from "node:test";
import assert from "node:assert/strict";
import {
  Game,
  Gate,
  visible,
  difficulty,
  clamp,
  expectedDps,
} from "../src/game.ts";
function run(g, ticks) {
  for (let i = 0; i < ticks; i++) g.step();
}
test("lane bounds and divider", () => {
  assert.equal(clamp(-1), 0.1);
  assert.equal(clamp(2), 0.9);
  const g = new Game();
  g.x = g.target = 0.5;
  g.step();
  assert.equal(g.gates[0].hits, 8n);
});
test("formation cap and logical volley damage", () => {
  for (const n of [0n, 1n, 39n, 40n, 41n, 1000n, 2n ** 70n]) {
    const g = new Game();
    g.count = n;
    g.spawn(true);
    g.enemies[0].hp = n + 1n;
    g.volley();
    assert.equal(g.enemies[0].hp, 1n);
    assert.equal(visible(n), Math.min(40, Number(n)));
  }
});
test("crossing shot, simultaneous breaches, 60 tick fail and reset", () => {
  const g = new Game();
  g.tick = 1;
  g.spawn(false, 1);
  g.count = 12n;
  g.step();
  assert.equal(g.count, 11n);
  g.x = g.target = 0.8;
  g.count = 2n;
  g.spawn(false, 1);
  g.step();
  assert.equal(g.count, 0n);
  run(g, 59);
  assert.equal(g.failed, 1);
  g.step();
  assert.equal(g.count, 8n);
  assert.equal(g.tick, 0);
});
test("all tiers and last tick charge before crossing losses", () => {
  for (const [kind, values] of [
    [0, [9n, 10n, 11n]],
    [1, [10n, 12n, 14n]],
    [2, [4.5, 5, 5.5]],
    [3, [12n, 14n, 16n]],
  ]) {
    for (let tier = 0; tier < 3; tier++) {
      const g = new Game();
      g.tick = 1;
      g.x = g.target = 0.5;
      const gate = new Gate(kind, 8n);
      gate.age = 359;
      gate.hits = BigInt(Math.max(0, tier * 32 - 8));
      g.gates.push(gate);
      g.spawn(false, 1);
      g.step();
      assert.equal(kind === 2 ? g.rate : g.count + 5n, values[tier]);
      assert.equal(g.gates.length, 0);
    }
  }
  const g = new Game();
  run(g, 216);
  assert.equal(g.count, 8n);
  assert.equal(g.gates.length, 0);
});
test("opening gate reachable, boss and rollover", () => {
  const g = new Game();
  g.target = 0.75;
  run(g, 216);
  assert.equal(g.count, 11n);
  g.target = 0.25;
  run(g, 1200 - 216);
  g.target = g.x = 0.75;
  g.step();
  assert.equal(g.enemies.find((e) => e.boss).hp, 321n);
  g.count = 100n;
  run(g, 478);
  assert.ok(g.enemies.some((e) => e.boss));
  g.step();
  assert.equal(g.enemies.length, 0);
  run(g, 120);
  assert.equal(g.wave, 2);
  assert.deepEqual(difficulty(4), {
    hp: 16n,
    width: 7,
    bossHP: 1569n,
    travel: 300,
    bossTravel: 420,
  });
});
test("ten-wave strategy replays match across frame grouping", () => {
  for (const strategy of ["left", "right", "switch"]) {
    function replay(group) {
      const g = new Game();
      for (let i = 0; i < 18000; i += group)
        for (let j = 0; j < group; j++) {
          g.target =
            strategy === "right" ||
            (strategy === "switch" &&
              [3.6, 12, 18, 23].some(
                (t) => g.tick / 60 < t && g.tick / 60 > t - 1.2,
              ))
              ? 0.75
              : 0.25;
          g.step();
          if (g.failed) return [g.wave, g.tick, g.count];
        }
      return [g.wave, g.tick, g.count];
    }
    const result = replay(1);
    console.log(strategy, result);
    assert.deepEqual(result, replay(2));
    if (strategy === "switch") assert.deepEqual(result, [11, 0, 89n]);
  }
});
test("sweeping across the divider during contact claims only once", () => {
  const g = new Game();
  run(g, 207);
  g.x = 0.49;
  g.target = 0.75;
  g.step();
  assert.equal(g.count, 9n);
  run(g, 12);
  assert.equal(g.count, 9n);
});

function claimMultiplier(g, tier) {
  const gate = new Gate(3, g.count);
  gate.age = 359;
  gate.charge(gate.cost * BigInt(tier));
  g.x = g.target = 0.75;
  g.fire = 0;
  g.gates.push(gate);
  g.step();
  return gate.label;
}
test("multiple claims share a wave cap and cannot restore casualties", () => {
  const g = new Game();
  g.tick = 1;
  g.count = 9n;
  assert.equal(claimMultiplier(g, 0), "×1.5");
  assert.equal(g.count, 13n);
  assert.equal(claimMultiplier(g, 1), "×1.75");
  assert.equal(g.count, 15n);
  assert.equal(claimMultiplier(g, 2), "×2");
  assert.equal(g.count, 18n);
  g.spawn(false, 1);
  claimMultiplier(g, 2);
  assert.equal(g.temporary, 4n);
  claimMultiplier(g, 2);
  assert.equal(g.count, 13n);
  g.tick = 1799;
  g.step();
  assert.equal(g.count, 9n);
  assert.equal(g.temporary, 0n);
  g.tick = 1;
  claimMultiplier(g, 2);
  assert.equal(g.count, 18n);
});
test("permanent casualties survive rollover and large bonuses stay exact", () => {
  const g = new Game();
  g.tick = 1;
  g.count = 2n ** 70n + 3n;
  claimMultiplier(g, 2);
  assert.equal(g.count, 2n ** 71n + 6n);
  const small = new Game();
  small.tick = 1;
  claimMultiplier(small, 0);
  small.spawn(false, 1);
  small.tick = 1799;
  small.step();
  assert.equal(small.count, 7n);
});
test("boss HP tracks benchmark DPS while two dense ranks leave gate time", () => {
  assert.equal(expectedDps(1), 70n);
  assert.equal(expectedDps(10), 680n);
  for (let wave = 1; wave <= 100; wave++) {
    const dps = expectedDps(wave);
    const { bossHP, hp, width } = difficulty(wave - 1);
    assert.ok(bossHP * 70n >= 321n * dps && (bossHP - 1n) * 70n < 321n * dps);
    assert.ok(hp * BigInt(2 * width) * 4n <= 3n * dps);
  }
});

test("visual and audio event consumption leaves simulation unchanged", () => {
  const silent = new Game(),
    withFeedback = new Game();
  const events = new Set();
  withFeedback.effect = (type) => events.add(type);
  run(silent, 1800);
  run(withFeedback, 1800);
  assert.ok(events.has("impact") && events.has("fire") && events.has("hit"));
  withFeedback.effect = silent.effect;
  assert.deepEqual(withFeedback, silent);
});

import { Profile } from "../src/progression.ts";
test("kills award coins once, breaches give nothing, purchases survive a restart", () => {
  const g = new Game();
  g.tick = 1;
  g.count = 321n;
  g.spawn(true);
  g.step();
  assert.equal(g.profile.coins, 40);
  g.spawn(false, 1);
  g.x = g.target = 0.75;
  g.step();
  assert.equal(g.profile.coins, 40);
  assert.equal(g.profile.select("squad"), false);
  g.profile.coins = 80;
  assert.ok(g.profile.select("squad"));
  assert.equal(g.profile.coins, 0);
  assert.equal(g.count, 316n);
  g.failed = 1;
  g.step();
  assert.equal(g.count, 9n);
  assert.equal(g.profile.levels.squad, 1);
});
test("shop bounds and stored data validation", () => {
  assert.deepEqual(Profile.read("{"), new Profile());
  assert.deepEqual(
    Profile.read('{"coins":-3,"levels":{"squad":6},"equipped":"rocket"}'),
    new Profile(),
  );
  const p = new Profile();
  p.coins = 3000;
  for (const id of [
    "squad",
    "squad",
    "squad",
    "speed",
    "speed",
    "pulse",
    "rocket",
  ])
    assert.ok(p.select(id));
  const balance = p.coins;
  assert.ok(!p.select("speed") && !p.select("squad"));
  assert.ok(p.select("pulse"));
  assert.equal(p.coins, balance);
  const game = new Game(Profile.read(JSON.stringify(p)));
  assert.equal(game.count, 11n);
  assert.equal(game.rate, 5);
  assert.equal(game.weapon, "pulse");
});
test("special volleys do not charge on the gate lane or boost gate damage", () => {
  for (const [id, period, damage] of [
    ["pulse", 5, 12n],
    ["rocket", 8, 16n],
  ]) {
    const g = new Game();
    g.profile.coins = 650;
    g.profile.select(id);
    g.failed = 1;
    g.step();
    g.spawn(true);
    for (let i = 1; i < period; i++) g.volley();
    const prev = g.enemies[0].hp;
    g.x = 0.75;
    g.gates.push(new Gate(0, 8n));
    g.volley();
    assert.equal(g.gates[0].hits, 8n);
    assert.equal(g.special, false);
    g.x = 0.25;
    g.volley();
    assert.equal(prev - g.enemies[0].hp, damage);
  }
});

test("ten-wave fully upgraded runs stay within the additive and multiplier budgets", () => {
  for (const weapon of ["pulse", "rocket"]) {
    const profile = new Profile();
    profile.coins = 3000;
    for (const key of ["squad", "squad", "squad", "speed", "speed", weapon])
      profile.select(key);
    const g = new Game(profile);
    for (let i = 0; i < 18000; i++) {
      g.target = [3.6, 12, 18, 23].some(
        (t) => g.tick / 60 < t && g.tick / 60 > t - 1.2,
      )
        ? 0.75
        : 0.25;
      g.step();
      assert.ok(g.count <= 2n * BigInt(11 + 9 * g.wave));
      assert.ok(g.rate <= 10);
    }
    assert.equal(g.wave, 11);
    console.log(weapon, g.count, g.rate);
  }
});

import { Streak } from "../src/feel.ts";
test("KO streak uses simulation ticks and expires after a one-second gap", () => {
  const s = new Streak();
  for (let i = 0; i < 5; i++) s.add(i * 15);
  assert.equal(s.active(120), true);
  assert.equal(s.active(121), false);
  assert.equal(s.add(121), 1);
  assert.equal(s.add(0), 1);
});
test("reward callouts report actual rounded gains and capped fire rate", () => {
  const g = new Game();
  g.count = 9n;
  const calls = [];
  g.effect = (type, x, p, n, detail) => {
    if (type === "claim") calls.push(detail);
  };
  g.tick = 1;
  claimMultiplier(g, 1);
  g.rate = 9.5;
  const gate = new Gate(2, g.count);
  gate.age = 359;
  gate.charge(gate.cost * 2n);
  g.gates.push(gate);
  g.step();
  assert.deepEqual(calls, ["+6 THIS WAVE", "+0.5 VOLLEYS/S"]);
});

test("a linked pair scores once per victim and never hits a brute or a distant rank", () => {
  const g = new Game();
  g.spawn(false, 0.6, true);
  g.spawn(false, 0.546, true);
  g.spawn(true, 0.53);
  g.spawn(false, 0);
  const events = [];
  g.effect = (type, x, p, n) => events.push([type, n]);
  g.count = 9n;
  g.volley();
  // Four in the first rank and three in the second. The outer three survive.
  assert.deepEqual(
    g.enemies.slice(0, 10).map((e) => e.hp),
    [0n, 0n, 0n, 0n, 3n, 3n, 0n, 0n, 0n, 3n],
  );
  assert.equal(g.kills, 7);
  assert.equal(g.profile.coins, 7);
  assert.equal(g.waveCoins, 7);
  assert.equal(g.charges, 3);
  assert.equal(g.enemies.find((e) => e.boss).hp, 321n);
  assert.ok(g.enemies.slice(-5).every((e) => e.hp === 3n));
  assert.equal(events.filter(([k]) => k === "blast").length, 2);
  assert.deepEqual(
    events.filter(([k]) => k === "cascade"),
    [["cascade", 2]],
  );
});
test("crossing explosives cannot trigger explosions or rewards by breaching", () => {
  const g = new Game();
  g.x = g.target = 0.75;
  g.tick = 3;
  g.spawn(false, 1, true);
  g.step();
  assert.equal(g.count, 3n);
  assert.equal(g.profile.coins, 0);
});
test("pulse ignites a nearby tank first, rocket splash rounds up and excludes the direct target", () => {
  const pulse = new Game();
  pulse.weapon = "pulse";
  pulse.volleyIndex = 4;
  pulse.count = 1n;
  pulse.spawn(false, 0.45);
  pulse.spawn(false, 0.39, true);
  pulse.volley();
  assert.equal(pulse.enemies[7].hp, 0n);
  assert.equal(pulse.enemies[0].hp, 2n);
  const rocket = new Game();
  rocket.weapon = "rocket";
  rocket.volleyIndex = 7;
  rocket.count = 1n;
  rocket.spawn(false, 0.55);
  rocket.volley();
  assert.deepEqual(
    rocket.enemies.map((e) => e.hp),
    [1n, 1n, 1n, 3n, 3n],
  );
});

test("overdrive lasts three enemy volleys and cannot boost gate hits or carry across waves", () => {
  const g = new Game();
  g.charges = 3;
  g.volley();
  assert.equal(g.charges, 3);
  g.gates.push(new Gate(0, 8n));
  g.x = 0.75;
  g.volley();
  assert.equal(g.gates[0].hits, 8n);
  assert.equal(g.charges, 3);
  g.x = 0.25;
  g.spawn(true);
  for (const amount of [10n, 10n, 10n, 8n]) {
    const before = g.enemies[0].hp;
    g.volley();
    assert.equal(before - g.enemies[0].hp, amount);
  }
  g.charges = 3;
  g.tick = 1799;
  g.step();
  assert.equal(g.charges, 0);
});
