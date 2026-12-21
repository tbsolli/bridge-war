import {
  StageCrescendoDirector,
  LENGTH,
  bossAt,
  runner,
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
  const rail = g.obstacles[0];
  if (rail && (rail.at - g.distance) / g.stage.speed < runner.airtime / 2)
    g.jump();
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
  run(g, 204);
  assert.equal(g.count, 8n);
  assert.equal(g.gates.length, 0);
});
test("opening gate reachable, boss and rollover", () => {
  const g = new Game();
  g.target = 0.75;
  run(g, 204);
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
    hp: 17n,
    width: 7,
    bossHP: 2761n,
  });
});
test("ten-wave strategy replays match across frame grouping", () => {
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
    if (strategy === "switch") assert.equal(result[0], 8);
    else assert.equal(result[0], 1);
  }
});
test("sweeping across the divider during contact claims only once", () => {
  const g = new Game();
  run(g, 196);
  g.x = 0.49;
  g.target = 0.75;
  g.step();
  assert.equal(g.count, 9n);
  run(g, 12);
  assert.equal(g.count, 9n);
});

function claimMultiplier(g, tier) {
  const gate = new Gate(3, g.count, undefined, g.gateX);
  gate.age = 359;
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
    const budget = 321n * dps * BigInt(Math.min(235, 100 + 19 * (wave - 1)));
    assert.ok(bossHP * 7000n >= budget && (bossHP - 1n) * 7000n < budget);
    assert.ok(hp * BigInt(2 * width) * 10n <= 11n * dps);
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

test("ten-wave fully upgraded runs stay within the additive and multiplier budgets", () => {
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
  g.distance = 1;
  claimMultiplier(g, 1);
  g.rate = 9.5;
  const gate = new Gate(2, g.count);
  gate.age = 359;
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
  run(g, 195);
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
    if (a.jumpQueued) b.jump();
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
      gate.age = 359;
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
  g.gates[0].age = 359;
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
  weapon.age = 359;
  g.step();
  assert.equal(g.weapon, "pulse");
  assert.equal(g.gates[0], large);
});

import {
  caps,
  modifiers,
  jumpHeight,
  finishRunway,
  railLead,
  HZ,
} from "../src/StageCrescendoDirector.ts";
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
test("distance phases, increasing baselines, opening relief and deterministic unlock order", () => {
  let prev;
  for (let i = 1; i <= 60; i++) {
    const d = new StageCrescendoDirector(i),
      base = d.sample(0);
    assert.deepEqual(d.activeModifiers, modifiers.slice(0, i - 1));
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
test("real fixed-step jump clears every contact and leaves recovery at all speeds", () => {
  for (let i = 1; i <= 12; i++) {
    const director = new StageCrescendoDirector(i);
    for (const mirror of [true, false]) {
      const plan = director.rails(mirror);
      assert.deepEqual(plan, director.rails(mirror));
      assert.ok(plan.filter((r) => r.peak).length >= 3);
      let lastJump = -100,
        dist = 0,
        t = 0,
        index = 0;
      while (dist < LENGTH) {
        const speed = director.sample(dist).speed;
        const r = plan[index];
        if (r) {
          if (
            (r.at - dist) / speed <= runner.airtime / 2 &&
            lastJump + runner.airtime * HZ < t
          ) {
            assert.ok((t - lastJump) / HZ >= runner.airtime + runner.recovery);
            lastJump = t;
          }
          if (Math.abs(r.at - dist) <= r.halfDepth + runner.halfDepth) {
            assert.ok(jumpHeight((t - lastJump) / HZ) > r.height);
          }
          if (dist > r.at + r.halfDepth + runner.halfDepth) index++;
        }
        t++;
        dist += speed / HZ;
      }
      assert.equal(index, plan.length);
      for (const [n, r] of plan.entries()) {
        assert.ok(
          director.validChunk(r, plan[n - 1], r.at - railLead, {
            x: 0.1,
            switchRemaining: 0.1,
            jumpReadyIn: 1,
          }),
        );
        if (r.peak && plan[n - 1].peak)
          assert.ok(
            r.at - plan[n - 1].at >
              runner.airtime * 1.3 * director.baselineSpeed,
          );
      }
    }
  }
});
test("validator rejects blocked lanes, short arcs, exhausted recovery and stacked peaks", () => {
  const d = new StageCrescendoDirector(8),
    r = d.rails().find((r) => r.peak);
  const player = { x: r.x, switchRemaining: 0, jumpReadyIn: 0 };
  for (const change of [
    { horizontalSpeed: 0.01 },
    { peakHeight: 0.25 },
    { airtime: 0.15 },
    { halfWidth: 0.33 },
    { halfDepth: 2 },
  ]) {
    assert.equal(
      d.validChunk(r, undefined, r.at - 12, player, { ...runner, ...change }),
      false,
    );
  }
  assert.equal(
    d.validChunk(r, undefined, r.at - 12, { ...player, switchRemaining: 2 }),
    false,
  );
  assert.equal(
    d.validChunk(r, { ...r, at: r.at - 4 }, r.at - 12, player),
    false,
  );
  assert.equal(
    d.validChunk(r, undefined, r.at - 6, { ...player, jumpReadyIn: 0.9 }),
    false,
  );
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
    assert.equal(g.enemies.length + g.obstacles.length + g.gates.length, 0);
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
  assert.ok(bonuses(twice).graze > bonuses(base).graze);
  assert.equal(bonuses([1, 0, 2, 1]).charge, 1.5);
  assert.equal(bonuses([1, 0, 2, 1]).recovery, 0.2);
  assert.ok(bonuses([1, 0, 2, 1]).pull > bonuses(base).pull);
  assert.equal(bonuses([20, 20, 20, 20]).recovery, 0.1);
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
test("outer hitbox scores one Slipstream Graze only after a clean pass", () => {
  for (const kind of ["drone", "hover", "laser"]) {
    const g = new Game();
    g.distance = 10;
    g.x = g.target = 0.57;
    g.obstacles = [{ ...g.plan[0], x: 0.25, at: 10.5, kind }];
    run(g, 25);
    assert.equal(g.combo, 1);
    assert.equal(g.count, 8n);
    assert.ok(g.charge > 0);
    g.x = g.target = 0.25;
    g.obstacles = [{ ...g.plan[0], x: 0.25, at: g.distance + 0.2, kind }];
    g.step();
    assert.equal(g.combo, 0);
    assert.equal(g.count, 6n);
  }
});
test("Overclock can only fire in peak and shatters glass and paired holo-crates", () => {
  const g = new Game();
  g.charge = 100;
  g.overclock();
  g.step();
  assert.equal(g.shield, 0);
  g.distance = 83;
  g.x = g.target = 0.25;
  g.overclock();
  for (const kind of ["laser", "hover"]) {
    g.obstacles = [
      { ...g.plan[0], x: 0.25, at: g.distance + 0.1, peak: true, kind },
    ];
    g.step();
  }
  assert.equal(g.charge, 0);
  assert.equal(g.count, 8n);
  assert.equal(g.journal.save.shards, 10);
  g.distance = finishRunway - 0.01;
  g.step();
  assert.equal(g.shield, 0);
});

test("every sector offering the crate contract has a playable four-crate burst", () => {
  for (let sector = 1; sector <= 12; sector++) {
    if (!goals(sector).some((c) => c.id === "crate")) continue;
    const g = new Game();
    // Enter through real portals so the combat rules, journal and plan agree.
    while (g.wave < sector) {
      g.distance = LENGTH - 0.01;
      g.step();
    }
    const chain = g.plan.filter((r) => r.peak);
    const first = chain.find(
      (r, i) =>
        r.kind !== "laser" && chain[i + 1] && chain[i + 1].kind !== "laser",
    );
    assert.ok(first);
    g.count = 1000n;
    g.distance = first.at - railLead;
    g.collect(8);
    let bursts = 0,
      shattered = 0;
    g.effect = (type, x, p, n) => {
      if (type === "shield") bursts++;
      if (type === "shatter") shattered += n;
    };
    while (g.distance < finishRunway && !g.failed) {
      const next = g.obstacles[0];
      if (next) g.target = next.at < first.at ? 1 - next.x : next.x;
      if (!bursts && g.distance >= first.at - 1.5) g.overclock();
      g.step();
    }
    assert.equal(bursts, 1);
    assert.ok(shattered >= 4);
    assert.ok(g.journal.save.unlocked.includes("crate"));
    g.distance = LENGTH - 0.01;
    g.step();
    assert.deepEqual(g.journal.progress, [0, 0, 0]);
    const restored = readSave(writeSave(g.journal.save));
    assert.ok(restored.unlocked.includes("crate"));
    assert.equal(restored.equipped, g.journal.save.equipped);
    assert.equal(loadout({ ...restored, equipped: "crate" }).badge, "RAM");
  }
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
