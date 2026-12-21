import {
  StageCrescendoDirector,
  LENGTH,
  bossAt,
  gateTravel,
} from "../src/StageCrescendoDirector.ts";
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
function defend(g) {
  const gate = g.gates[0];
  if (gate && ((1 - gate.progress) * gateTravel) / g.stage.speed < 1.5)
    return gate.x;
  const front = g.enemies[0];
  return front ? (front.x < 0.5 ? 0.25 : 0.75) : g.enemyX;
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
  g.distance = 1;
  g.spawn(false, 1);
  g.count = 12n;
  g.step();
  assert.equal(g.count, 10n);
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
      g.distance = 1;
      g.x = g.target = 0.5;
      const gate = new Gate(kind, 8n);
      gate.age = 359.5;
      gate.hits = BigInt(Math.max(0, tier * 32 - 8));
      g.gates.push(gate);
      g.spawn(false, 1);
      g.step();
      assert.equal(kind === 2 ? g.rate : g.count + 5n, values[tier]);
      assert.equal(g.gates.length, 0);
    }
  }
  const g = new Game();
  run(g, 240);
  assert.equal(g.count, 8n);
  assert.equal(g.gates.length, 0);
});
test("opening gate reachable, boss and rollover", () => {
  const g = new Game();
  g.target = 0.75;
  run(g, 240);
  assert.equal(g.count, 11n);
  g.count = 100n;
  g.target = 0.25;
  while (g.distance + g.stage.speed / 60 <= bossAt && !g.failed) {
    g.target = defend(g);
    g.step();
  }
  assert.equal(g.failed, 0);
  g.target = g.x = 0.75;
  g.step();
  assert.equal(g.enemies.find((e) => e.boss).hp, 321n);
  g.count = 100n;
  while (g.distance < 108.9) g.step();
  assert.ok(g.enemies.some((e) => e.boss));
  run(g, 4);
  assert.equal(g.enemies.length, 0);
  while (g.wave === 1 && !g.failed) g.step();
  assert.equal(g.wave, 2);
  assert.deepEqual(difficulty(4), {
    hp: 29n,
    width: 7,
    bossHP: 7968n,
  });
});
test("fixed strategy replays match across frame grouping", () => {
  for (const strategy of ["left", "right", "switch"]) {
    function replay(group) {
      const g = new Game();
      for (let i = 0; i < 18000; i += group)
        for (let j = 0; j < group; j++) {
          g.target =
            strategy === "switch"
              ? defend(g)
              : strategy === "right"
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
    if (strategy === "switch") assert.equal(result[0], 3);
    else assert.equal(result[0], 1);
  }
});
test("sweeping across the divider during contact claims only once", () => {
  const g = new Game();
  run(g, 229);
  g.x = 0.49;
  g.target = 0.75;
  g.step();
  assert.equal(g.count, 9n);
  run(g, 12);
  assert.equal(g.count, 9n);
});

function claimMultiplier(g, tier) {
  const gate = new Gate(3, g.count, undefined, g.gateX);
  gate.age = 359.5;
  gate.charge(gate.cost * BigInt(tier));
  g.x = g.target = g.gateX;
  g.fire = 0;
  g.gates.push(gate);
  g.step();
  return gate.label;
}
test("multiple claims share a wave cap and cannot restore casualties", () => {
  const g = new Game();
  g.distance = 1;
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
  g.distance = LENGTH - 0.01;
  g.step();
  assert.equal(g.count, 9n);
  assert.equal(g.temporary, 0n);
  g.distance = 1;
  claimMultiplier(g, 2);
  assert.equal(g.count, 18n);
});
test("permanent casualties survive rollover and large bonuses stay exact", () => {
  const g = new Game();
  g.distance = 1;
  g.count = 2n ** 70n + 3n;
  claimMultiplier(g, 2);
  assert.equal(g.count, 2n ** 71n + 6n);
  const small = new Game();
  small.distance = 1;
  claimMultiplier(small, 0);
  small.spawn(false, 1);
  small.distance = LENGTH - 0.01;
  small.step();
  assert.equal(small.count, 7n);
});
test("boss pressure and dense rank budgets scale with wave", () => {
  assert.equal(expectedDps(1), 70n);
  assert.equal(expectedDps(10), 680n);
  for (let wave = 1; wave <= 100; wave++) {
    const dps = expectedDps(wave);
    const { bossHP, hp, width } = difficulty(wave - 1);
    const budget = 321n * dps * BigInt(Math.min(850, 100 + 102 * (wave - 1)));
    assert.ok(bossHP * 7000n >= budget && (bossHP - 1n) * 7000n < budget);
    assert.ok(hp * BigInt(2 * width) * 20n <= 29n * dps);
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
  g.distance = 1;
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
    g.x = g.gateX;
    g.gates.push(new Gate(0, 8n, undefined, g.gateX));
    g.volley();
    assert.equal(g.gates[0].hits, 8n);
    assert.equal(g.special, false);
    g.x = g.enemyX;
    g.volley();
    assert.equal(prev - g.enemies[0].hp, damage);
  }
});

test("fully upgraded runs stay within the additive and multiplier budgets", () => {
  for (const weapon of ["pulse", "rocket"]) {
    const profile = new Profile();
    profile.coins = 3000;
    for (const key of ["squad", "squad", "squad", "speed", "speed", weapon])
      profile.select(key);
    const g = new Game(profile);
    for (let i = 0; i < 18000 && g.wave < 11 && !g.failed; i++) {
      g.target = defend(g);
      if (g.distance > 98) g.overclock();
      g.step();
      assert.ok(g.count <= 2n * BigInt(11 + 9 * g.wave));
      assert.ok(g.rate <= 10);
    }
    assert.equal(g.wave, 4);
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
  g.distance = 1;
  claimMultiplier(g, 1);
  g.rate = 9.5;
  const gate = new Gate(2, g.count);
  gate.age = 359.5;
  gate.charge(gate.cost * 2n);
  g.gates.push(gate);
  g.step();
  assert.deepEqual(calls, ["+6 THIS SECTOR", "+0.5 VOLLEYS/S"]);
});

test("a linked pair scores once per victim and never hits a brute or a distant rank", () => {
  const g = new Game();
  g.spawn(false, 0.6, true);
  g.spawn(false, 0.546, true);
  g.spawn(true, 0.53);
  g.spawn(false, 0);
  const events = [];
  g.effect = (type, x, p, n) => events.push([type, n]);
  g.count = 12n;
  g.volley();
  // Four in the first rank and three in the second. The outer three survive.
  assert.deepEqual(
    g.enemies.slice(0, 10).map((e) => e.hp),
    [0n, 0n, 0n, 0n, 4n, 4n, 0n, 0n, 0n, 4n],
  );
  assert.equal(g.kills, 7);
  assert.equal(g.profile.coins, 7);
  assert.equal(g.waveCoins, 7);
  assert.equal(g.charges, 3);
  assert.equal(g.enemies.find((e) => e.boss).hp, 321n);
  assert.ok(g.enemies.slice(-5).every((e) => e.hp === 4n));
  assert.equal(events.filter(([k]) => k === "blast").length, 2);
  assert.deepEqual(
    events.filter(([k]) => k === "cascade"),
    [["cascade", 2]],
  );
});
test("crossing explosives cannot trigger explosions or rewards by breaching", () => {
  const g = new Game();
  g.x = g.target = 0.75;
  g.distance = 3;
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
  assert.equal(pulse.enemies[0].hp, 3n);
  const rocket = new Game();
  rocket.weapon = "rocket";
  rocket.volleyIndex = 7;
  rocket.count = 1n;
  rocket.spawn(false, 0.55);
  rocket.volley();
  assert.deepEqual(
    rocket.enemies.map((e) => e.hp),
    [2n, 2n, 2n, 4n, 4n],
  );
});

test("overdrive lasts three enemy volleys and cannot boost gate hits or carry across waves", () => {
  const g = new Game();
  g.charges = 3;
  g.volley();
  assert.equal(g.charges, 3);
  g.gates.push(new Gate(0, 8n, undefined, g.gateX));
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
  g.distance = LENGTH - 0.01;
  g.step();
  assert.equal(g.charges, 0);
});

test("lane order varies at boundaries, never repeats three times and flips on restart", () => {
  const g = new Game();
  const lanes = Array.from({ length: 24 }, (_, i) => g.enemyLane(i + 1));
  assert.deepEqual(lanes.slice(0, 4), [0.25, 0.75, 0.75, 0.25]);
  for (let i = 2; i < lanes.length; i++)
    assert.ok(lanes[i] !== lanes[i - 1] || lanes[i] !== lanes[i - 2]);
  g.distance = LENGTH - 0.01;
  g.step();
  assert.equal(g.enemyX, 0.75);
  assert.equal(g.x, 0.25);
  g.step();
  assert.ok(g.enemies.every((e) => e.x > 0.5));
  assert.equal(g.gateX, 0.25);
  g.failed = 1;
  g.step();
  assert.equal(g.wave, 1);
  assert.equal(g.x, 0.75);
  g.failed = 1;
  g.step();
  assert.equal(g.x, 0.25);
});
test("mirrored sweep charges once and the divider targets right-hand enemies", () => {
  const g = new Game(new Profile(), true);
  g.x = g.target = 0.5;
  g.step();
  assert.equal(g.gates[0].hits, 0n);
  assert.equal(g.kills, 2);
  run(g, 228);
  g.x = 0.51;
  g.target = 0.25;
  g.step();
  assert.equal(g.count, 9n);
  assert.equal(g.gates.length, 0);
  run(g, 12);
  assert.equal(g.count, 9n);
});
test("mirrored combat and gate claims produce equal results for mirrored drags", () => {
  const a = new Game(),
    b = new Game(new Profile(), true);
  for (let i = 0; i < 3600; i++) {
    a.target = defend(a);
    b.target = 1 - a.target;

    a.step();
    b.step();
    assert.equal(a.count, b.count);
    assert.equal(a.kills, b.kills);
    assert.equal(a.rate, b.rate);
    assert.equal(a.failed, 0);
    if (a.distance > bossAt && a.distance < bossAt + 0.07) {
      assert.equal(a.enemies.find((e) => e.boss).x, a.enemyX);
      assert.equal(b.enemies.find((e) => e.boss).x, b.enemyX);
    }
  }
});

test("gold gates switch the whole squad, scale cadence and restore the starting kit", () => {
  for (const [start, offer, base] of [
    ["rifle", "pulse", 5],
    ["pulse", "rocket", 8],
    ["rocket", "pulse", 5],
  ]) {
    for (const tier of [0, 1, 2]) {
      const p = new Profile();
      p.equipped = start;
      const g = new Game(p);
      g.distance = 14;
      g.step();
      const gate = g.gates[0];
      assert.equal(gate.weapon, offer);
      gate.charge(gate.cost * BigInt(tier));
      gate.age = 359.5;
      g.x = g.target = g.gateX;
      g.fire = 0;
      g.step();
      assert.equal(g.weapon, offer);
      assert.equal(g.interval, base - tier);
      assert.equal(g.count, 8n);
      assert.equal(p.equipped, start);
      g.x = g.target = g.enemyX;
      g.spawn(true);
      for (let i = 1; i <= base - tier; i++) {
        g.volley();
        assert.equal(g.special, i === base - tier);
      }
      g.distance = LENGTH - 0.01;
      g.step();
      assert.equal(g.weapon, start);
      assert.equal(g.borrowed, false);
    }
  }
});
test("missing a weapon gate leaves the kit unchanged and wave two offers rockets", () => {
  const g = new Game();
  g.distance = 14;
  g.step();
  g.gates[0].age = 359.5;
  g.step();
  assert.equal(g.weapon, "rifle");
  g.distance = LENGTH - 0.01;
  g.step();
  g.distance = 14;
  g.step();
  assert.equal(g.gates[0].weapon, "rocket");
});
test("each wave changes spawn sides without moving existing enemies or gates", () => {
  for (let wave = 1; wave <= 24; wave++) {
    const g = new Game();
    g.director = new StageCrescendoDirector(wave);
    g.rows = g.director.rows();
    const sides = [];
    for (const t of [0, 14, 22, 44, 66]) {
      g.distance = t;
      g.schedule();
      const gate = g.gates.at(-1);
      assert.equal(gate.x, g.gateX);
      g.spawn();
      assert.equal(g.enemies.at(-1).x < 0.5, g.enemyX < 0.5);
      sides.push(gate.x);
    }
    assert.ok(sides.filter((x, i) => i > 0 && x !== sides[i - 1]).length >= 2);
    assert.deepEqual(
      g.gates.map((gate) => gate.x),
      sides,
    );
    assert.equal(g.enemies[0].x < 0.5, sides[0] > 0.5);
  }
});
test("mixed lanes target the nearest object, but collect by position", () => {
  const g = new Game();
  g.distance = 14;
  g.schedule();
  const [weapon] = g.gates;
  weapon.age = 240;
  for (const enemy of g.enemies) enemy.progress += 8 * enemy.speed;
  g.distance = 22;
  g.rows = [22];
  g.schedule();
  const large = g.gates[1];
  g.x = 0.25;
  g.count = 100n;
  g.volley();
  assert.equal(large.hits, 0n);
  assert.equal(g.kills, 10);
  assert.ok(g.enemies.filter((e) => e.x > 0.5).every((e) => e.hp === e.max));
  g.volley();
  assert.equal(large.hits, large.cost * 2n);
  g.x = g.target = 0.75;
  g.volley();
  assert.equal(weapon.hits, weapon.cost * 2n);
  assert.equal(g.kills, 10);
  weapon.age = 359.5;
  g.step();
  assert.equal(g.weapon, "pulse");
  assert.equal(g.gates[0], large);
});

import { caps, finishRunway } from "../src/StageCrescendoDirector.ts";
import {
  stack,
  bonuses,
  portals,
  goals,
  record,
  startSector,
  readSave,
  writeSave,
  district,
  loadout,
} from "../src/cyber.ts";
test("distance phases, increasing baselines, opening relief", () => {
  let prev;
  for (let i = 1; i <= 60; i++) {
    const d = new StageCrescendoDirector(i),
      base = d.sample(0);

    if (prev) {
      for (const [key, cap] of [
        ["speed", caps.speed],
        ["density", caps.density],
      ]) {
        assert.ok(
          Math.abs(base[key] - Math.min(cap, prev.sample(0)[key] * 1.1)) <
            1e-10,
        );
        if (prev.sample(0)[key] < cap)
          assert.ok(base[key] > prev.sample(0)[key]);
        assert.ok(
          d.sample(0.15 * LENGTH)[key] < prev.sample(0.919 * LENGTH)[key],
        );
      }
    }
    assert.equal(d.sample(bossAt - 0.01).phase, "build");
    assert.equal(d.sample(bossAt).phase, "peak");
    assert.equal(d.sample(finishRunway).phase, "breather");
    assert.ok(d.sample(bossAt).tension > d.sample(bossAt - 0.01).tension);
    assert.ok(d.sample(LENGTH).tension < base.tension);
    for (let x = -1; x <= LENGTH + 1; x++) {
      const s = d.sample(x);
      assert.ok(
        s.tension >= 0 &&
          s.tension <= 1 &&
          s.stageProgress >= 0 &&
          s.stageProgress <= 1,
      );
    }
    prev = d;
  }
});
test("shard lines are deterministic, stay on deck and cannot cost soldiers", () => {
  for (let i = 1; i <= 12; i++) {
    const director = new StageCrescendoDirector(i);
    const lines = director.shardLines();
    assert.deepEqual(lines, director.shardLines());
    assert.deepEqual(
      director.shardLines(true),
      lines.map((l) => ({ ...l, x: 1 - l.x })),
    );
    assert.ok(lines.every((l) => l.at + 0.8 < finishRunway));
  }
  for (const x of [0.1, 0.5, 0.9]) {
    const g = new Game();
    g.x = g.target = x;
    g.spawn = () => {};
    // Isolate ground pickups from unrelated gate rewards and breaches.
    while (g.wave === 1 && !g.failed) {
      g.step();
      g.gates.length = 0;
    }
    assert.equal(g.count, 8n);
    assert.equal(g.shards.length, 0);
    assert.equal(g.journal.save.shards, x === 0.5 ? 0 : 12);
  }
});
test("sector progress follows distance and gives a clear runway with pickups and one gate", () => {
  const g = new Game();
  g.tick = 50000;
  g.distance = finishRunway - 0.01;
  g.x = g.target = 0.25;
  const seen = [];
  g.effect = (type) => seen.push(type);
  while (g.wave === 1) {
    g.step();
    assert.equal(g.enemies.length + g.shards.length + g.gates.length, 0);
  }
  assert.equal(g.wave, 2);
  assert.equal(g.profile.coins, 10);
  assert.equal(seen.filter((t) => t === "finish").length, 1);
  assert.deepEqual(g.stacks, [1, 0, 0, 0]);
  assert.equal(g.distance, 0);
});
test("portal pairs, district cycling and bounded mod stacking", () => {
  assert.equal(new Set([1, 2, 3, 4].map((i) => district(i).name)).size, 4);
  for (let i = 1; i < 50; i++) {
    assert.deepEqual(portals(i), portals(i + 6));
    assert.notEqual(...portals(i));
  }
  const base = [0, 0, 0, 0];
  const twice = stack(stack(base, 1), 1);
  assert.deepEqual(base, [0, 0, 0, 0]);
  assert.equal(bonuses(twice).multiplier, 1.5);

  assert.equal(bonuses([1, 0, 2, 1]).charge, 1.5);
  assert.equal(bonuses([1, 0, 2, 1]).cooldownReduction, 1);
  assert.ok(bonuses([1, 0, 2, 1]).pull > bonuses(base).pull);
  assert.equal(bonuses([20, 20, 20, 20]).cooldownReduction, 5);
});
test("three contracts rotate, unlock once, survive sector and local save transitions", () => {
  let j = startSector(1, readSave(null));
  const original = j;
  for (let i = 0; i < 4; i++) j = record(j, "graze");
  assert.deepEqual(original.progress, [0, 0, 0]);
  assert.deepEqual(j.save.unlocked, ["graze"]);
  j = startSector(2, j.save);
  assert.deepEqual(j.progress, [0, 0, 0]);
  assert.notDeepEqual(goals(1), goals(2));
  for (let i = 0; i < 2; i++) j = record(j, "drone");
  assert.equal(loadout(j.save).badge, "ACE");
  assert.deepEqual(readSave(writeSave(j.save)), j.save);
  assert.deepEqual(
    readSave('{"shards":-2,"unlocked":["bogus"]}'),
    readSave(null),
  );
  const g = new Game(undefined, false, j.save);
  g.distance = LENGTH - 0.01;
  g.step();
  assert.equal(g.journal.sector, 2);
  g.failed = 1;
  g.step();
  assert.equal(g.journal.sector, 1);
  assert.deepEqual(g.journal.save, j.save);
  assert.deepEqual(g.stacks, [0, 0, 0, 0]);
});
test("gate pickups build combo and unlock the existing ION kit without jumping", () => {
  const g = new Game();
  g.distance = 1;
  g.x = g.target = 0.75;
  for (let i = 0; i < 3; i++) {
    const gate = new Gate(0, g.count);
    gate.age = 359.5;
    g.gates.push(gate);
    g.step();
  }
  assert.equal(g.combo, 3);
  assert.equal(loadout(readSave(writeSave(g.journal.save))).badge, "ION");
  g.spawn(false, 1);
  g.step();
  assert.equal(g.combo, 0);
});
test("Overclock protects against breaches and doubles ground shards only at peak", () => {
  const g = new Game();
  g.charge = 100;
  g.overclock();
  g.step();
  assert.equal(g.shield, 0);
  g.distance = 83;
  g.overclock();
  g.shards.push({ at: 83, x: g.x });
  g.spawn(false, 1);
  g.step();
  assert.equal(g.count, 8n);
  assert.equal(g.journal.save.shards, 2);
  assert.equal(g.charge, 0);
  g.distance = finishRunway - 0.01;
  g.step();
  assert.equal(g.shield, 0);
});
test("peak contract requires a live combo from entry to exit", () => {
  for (const lose of [false, true]) {
    const g = new Game();
    g.distance = bossAt - 0.01;
    g.combo = 1;
    g.step();
    if (lose) {
      g.fire = 0;
      g.spawn(false, 1);
      g.step();
    }
    g.distance = finishRunway - 0.01;
    g.step();
    assert.equal(g.journal.save.unlocked.includes("clean"), !lose);
  }
});

import { techs, medals, tuning } from "../src/progression.ts";
test("old saves keep inventory and shard totals fund exactly fifteen permanent builds", () => {
  const p = Profile.read(
    '{"coins":60,"levels":{"pulse":1},"equipped":"pulse"}',
  );
  assert.equal(p.equipped, "pulse");
  assert.equal(p.available(8), 8);
  assert.equal(p.build("laser", 999), false);
  assert.equal(p.equip("tesla"), false);
  assert.equal(p.build("minigun", 7), false);
  assert.ok(p.build("minigun", 8));
  assert.equal(p.available(8), 0);
  assert.equal(p.build("minigun", 18), false);
  assert.equal(p.coins, 60);
  for (const id of techs) {
    while (p.buildings[id] < 5) assert.ok(p.build(id, 2000));
    assert.ok(!p.build(id, 2000));
  }
  assert.equal(p.builds, 15);
  assert.ok(p.equip("laser"));
  assert.deepEqual(Profile.read(JSON.stringify(p)), p);
  const invalid = Profile.read(
    '{"equipped":"laser","buildings":{"laser":6,"minigun":-1},"claimed":[500]}',
  );
  assert.deepEqual(invalid, new Profile());
});
test("achievement payouts persist and cannot be collected twice", () => {
  const g = new Game();
  assert.equal(g.profile.claim(0), false);
  run(g, 155);
  assert.ok(g.profile.stats.kills >= 25);
  const balance = g.profile.coins;
  assert.ok(g.profile.claim(0));
  assert.equal(g.profile.coins, balance + medals[0][3]);
  const p = Profile.read(JSON.stringify(g.profile));
  assert.equal(p.claim(0), false);
  assert.equal(p.coins, g.profile.coins);
  const kills = p.stats.kills;
  g.restart();
  assert.equal(g.profile.stats.kills, kills);
});
function workshop(id, rank) {
  const p = new Profile();
  p.buildings[id] = rank;
  p.equip(id);
  return new Game(p);
}
test("minigun ramps up only against live enemies and construction waits for next run", () => {
  const g = workshop("minigun", 1);
  g.spawn(true);
  for (let i = 0; i < 6; i++) g.volley();
  assert.equal(g.combatRate, 7);
  assert.ok(g.profile.build("minigun", 26));
  assert.equal(g.rank, 1);
  g.x = g.gateX;
  g.gates.push(new Gate(0, 8n));
  g.volley();
  assert.equal(g.combatRate, 4);
  assert.equal(g.gates[0].hits, 8n);
  assert.equal(g.volleyIndex, 6);
  g.restart();
  assert.equal(g.rank, 2);
});
test("laser and lightning scale to five ranks with distinct targets inside one lane", () => {
  for (const id of ["laser", "tesla"])
    for (let rank = 1; rank <= 5; rank++) {
      const g = workshop(id, rank);
      g.spawn(false, 0.55);
      g.spawn(false, 0.5);
      g.spawn(false, 0.55, false, 0.75);
      const targets = new Set();
      g.effect = (type, x, z) => {
        if (type === (id === "laser" ? "beam" : "link"))
          targets.add(x + "," + z);
      };
      g.volleyIndex = g.interval - 1;
      g.volley();
      assert.equal(targets.size, 2 + rank);
      assert.ok(g.enemies.slice(10).every((e) => e.hp === e.max));
      assert.equal(
        g.profile.stats.kills,
        g.enemies.filter((e) => !e.hp).length,
      );
    }
});
test("HQ critical hits are deterministic, gold gates boost the chosen weapon for one sector", () => {
  const g = workshop("laser", 5);
  g.spawn(true);
  g.volleyIndex = tuning(5).critEvery - 1;
  g.volley();
  assert.equal(g.enemies[0].hp, 309n);
  g.distance = 14;
  g.step();
  const gate = g.gates[0];
  assert.equal(gate.weapon, "laser");
  gate.age = 359.5;
  gate.charge(gate.cost * 2n);
  g.x = g.target = gate.x;
  g.step();
  assert.equal(g.interval, 2);
  g.distance = LENGTH - 0.01;
  g.step();
  assert.equal(g.interval, 5);
  assert.equal(g.rank, 5);
});

test("rocket-triggered tanks extend a blast beyond standard tank range", () => {
  const g = new Game();
  g.weapon = "rocket";
  g.volleyIndex = 7;
  g.count = 1n;
  g.spawn(false, 0.6);
  g.enemies[2].explosive = true;
  g.volley();
  assert.equal(g.enemies[4].hp, 0n);
  assert.equal(g.profile.stats.kills, g.kills);
});
test("HQ loadouts replay until defeat identically with different presentation rates", () => {
  for (const id of techs) {
    function replay(group) {
      const g = workshop(id, 5);
      let specials = 0;
      if (group === 1)
        g.effect = (event) => {
          if (event === "crit") specials++;
        };
      for (let i = 0; i < 18000 && g.wave <= 10 && !g.failed; i += group) {
        for (let f = 0; f < group && !g.failed && g.wave <= 10; f++) {
          g.target = defend(g);
          g.step();
          assert.ok(g.count <= 2n * BigInt(8 + 9 * g.wave));
        }
      }
      if (group === 1) assert.ok(specials > 0);
      return [g.wave, g.tick, g.count, g.profile.stats, g.profile.coins];
    }
    const result = replay(1);
    assert.deepEqual(replay(2), result);
    assert.equal(result[0], { minigun: 4, laser: 5, tesla: 4 }[id]);
    console.log(id, result[0], result[2]);
  }
});

test("boss escorts have two armored guards and each breach only costs two once", () => {
  const g = new Game();
  g.distance = 74;
  g.schedule();
  g.enemies = g.enemies.filter((e) => e.armored);
  assert.deepEqual(
    g.enemies.map((e) => e.hp),
    [12n, 12n],
  );
  g.distance = 75;
  g.fire = 0;
  for (const e of g.enemies) e.progress = 1;
  g.step();
  assert.equal(g.count, 4n);
  g.step();
  assert.equal(g.count, 4n);
});
test("raids attack opposite the main ranks with guards during build and later peaks", () => {
  for (const wave of [1, 2, 3])
    for (const mirror of [false, true]) {
      const director = new StageCrescendoDirector(wave);
      assert.deepEqual(director.flankDistances, [29, 51, 79, 87]);
      for (const at of director.flankDistances) {
        const g = new Game(new Profile(), mirror);
        g.director = director;
        g.rows = director.rows();
        g.rules = director.combat;
        g.distance = at;
        g.schedule();
        const flank = g.enemies.filter((e) => e.x < 0.5 !== g.enemyX < 0.5);
        assert.equal(flank.length, 2 * g.rules.width);
        assert.equal(
          flank.filter((e) => e.armored).length,
          at < bossAt || wave >= 2 ? 2 : 0,
        );
      }
    }
});
test("slower sectors give time to react without slowing controls or auto-fire", () => {
  for (const [wave, ticks] of [
    [1, 2144],
    [5, 1614],
  ]) {
    const director = new StageCrescendoDirector(wave);
    let distance = 0;
    for (let i = 0; i < ticks - 1; i++)
      distance += director.sample(distance).speed / 60;
    assert.ok(distance < LENGTH);
    assert.ok(distance + director.sample(distance).speed / 60 >= LENGTH);
  }
  const g = new Game();
  g.target = 0.75;
  run(g, 6);
  assert.ok(g.x > 0.5);
  assert.equal(g.rate, 4);
});
test("Overclock blocks infantry but only halves brute pressure", () => {
  for (const shield of [0, 60]) {
    const g = new Game();
    g.distance = 100;
    g.count = 100n;
    g.fire = 0;
    g.spawn(true, 1);
    g.spawn(false, 1, false, g.enemyX, true);
    g.shield = shield;
    g.step();
    assert.equal(g.count, shield ? 83n : 60n);
  }
});
