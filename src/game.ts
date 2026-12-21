import {
  bonuses,
  mods,
  portals,
  stack,
  record,
  readSave,
  startSector,
  type Stacks,
} from "./cyber.ts";
import {
  Profile,
  weapons,
  reward,
  isTech,
  tuning,
  type Weapon,
} from "./progression.ts";
export { difficulty, expectedDps } from "./StageCrescendoDirector.ts";
import {
  START_COUNT,
  START_RATE,
  MAX_RATE,
  StageCrescendoDirector,
  HZ,
  LENGTH,
  runner,
  gateBeats,
  gateTravel,
  weaponBeat,
  redTravel,
  bossTravel,
  bossAt,
  escortAt,
  armor,
  shardLead,
  finishRunway,
} from "./StageCrescendoDirector.ts";
export { HZ };
export const visible = (count: bigint) => Number(count > 40n ? 40n : count);
export const clamp = (x: number) => Math.min(0.9, Math.max(0.1, x));
const MULTIPLIER_QUARTERS = [6n, 7n, 8n] as const;

export type Enemy = {
  x: number;
  progress: number;
  speed: number;
  hp: bigint;
  max: bigint;
  boss: boolean;
  explosive: boolean;
  armored: boolean;
};
export const overdrive = { charges: 3, divisor: 4n };
export const blast = { tank: 1.35, rocket: 1.85, arc: 3 };
function distanceSquared(a: Enemy, b: Enemy) {
  return ((a.x - b.x) * 10) ** 2 + ((a.progress - b.progress) * 19) ** 2;
}
export class Gate {
  kind: number;
  cost: bigint;
  hits = 0n;
  age = 0;
  weapon?: Exclude<Weapon, "rifle">;
  readonly x: number;
  constructor(
    kind: number,
    count: bigint,
    weapon?: Exclude<Weapon, "rifle">,
    x = 0.75,
  ) {
    this.x = x;
    this.weapon = weapon;
    this.kind = kind;
    this.cost = count * 4n;
  }
  get tier() {
    return Number(this.hits / this.cost);
  }
  get progress() {
    return this.age / 360;
  }
  get multiplierQuarters() {
    return MULTIPLIER_QUARTERS[this.tier];
  }
  get label() {
    if (this.weapon)
      return this.weapon.toUpperCase() + " " + ["I", "II", "III"][this.tier];
    const n = this.tier + 1;
    return [
      "+" + n,
      "+" + 2 * n,
      "+" + n / 2 + "/s",
      "×" + Number(this.multiplierQuarters) / 4,
    ][this.kind];
  }
  charge(n: bigint) {
    this.hits += n;
    if (this.hits > 2n * this.cost) this.hits = 2n * this.cost;
  }
}
export type Effect = (
  type:
    | "beam"
    | "crit"
    | "link"
    | "shield"
    | "shard"
    | "unlock"
    | "finish"
    | "pickup"
    | "blast"
    | "cascade"
    | "arc"
    | "impact"
    | "hit"
    | "claim"
    | "loss"
    | "fire"
    | "pop",
  x: number,
  p: number,
  n: number,
  detail?: string,
) => void;
const sameLane = (a: number, b: number) => a < 0.5 === b < 0.5;
// Only new spawns change sides. Switch on gate beats so both streams stay readable.
const switches = [
  [22, 44],
  [22, 66],
  [22, 44, 66],
];
const enemySides = [0.25, 0.75, 0.75, 0.25, 0.75, 0.25, 0.25, 0.75];
export class Game {
  director = new StageCrescendoDirector();
  distance = 0;
  get stage() {
    return this.director.sample(this.distance);
  }
  get wave() {
    return this.director.stageIndex;
  }
  get stageProgress() {
    return this.stage.stageProgress;
  }
  get tension() {
    return this.stage.tension;
  }
  rows = this.director.rows();
  flanks = this.director.flankDistances;
  lines: ReturnType<StageCrescendoDirector["shardLines"]>;
  shards: { at: number; x: number }[] = [];
  journal = startSector(1, readSave(null));
  stacks: Stacks = [0, 0, 0, 0];
  get perks() {
    return bonuses(this.stacks);
  }
  get choices() {
    return portals(this.wave);
  }
  combo = 0;
  cleanPeak = false;
  charge = 0;
  shield = 0;

  burstQueued = false;

  overclock() {
    if (
      !this.failed &&
      this.stage.phase === "peak" &&
      this.charge >= 100 &&
      !this.shield
    )
      this.burstQueued = true;
  }
  award(key: Parameters<typeof record>[1], amount = 1) {
    const prior = this.journal.save;
    this.journal = record(this.journal, key, amount);
    if (this.journal.save.unlocked.length > prior.unlocked.length)
      this.effect("unlock", this.x, 1, 1, key);
  }
  collect(base: number) {
    const n = Math.floor(
      base * this.perks.multiplier * (1 + Math.min(5, this.combo) * 0.2),
    );
    this.award("shards", n);
    if (!this.shield)
      this.charge = Math.min(100, this.charge + base * 14 * this.perks.charge);
  }
  pickups: { x: number; at: number }[] = [];
  switchTicks = 0;
  mirrored: boolean;
  enemyLane(wave: number) {
    const center = enemySides[(wave - 1) % enemySides.length];
    return this.mirrored ? 1 - center : center;
  }
  get enemyX() {
    return this.sideAt(this.distance);
  }
  sideAt(distance: number) {
    const start = this.enemyLane(this.wave);
    const beats = switches[(this.wave - 1) % switches.length];
    let x = start;
    for (const beat of beats) if (distance >= beat) x = 1 - x;
    return x;
  }
  get gateX() {
    return 1 - this.enemyX;
  }
  get onGate() {
    return this.aimGate !== undefined;
  }
  get frontEnemy() {
    return this.enemies.find((e) => e.hp && sameLane(e.x, this.x));
  }
  get aimGate() {
    const gate = this.gates.find((g) => sameLane(g.x, this.x));
    return gate && gate.progress >= (this.frontEnemy?.progress ?? -Infinity)
      ? gate
      : undefined;
  }
  profile: Profile;
  weapon: Weapon;
  startingWeapon: Weapon;
  weaponTier = 0;
  rank = 0;
  spin = 0;
  get boostTier() {
    return this.weaponTier + Number(this.borrowed && this.rank > 0);
  }
  get combatRate() {
    return this.weapon === "minigun"
      ? this.rate +
          Math.min(tuning(this.rank).rpmBonus + this.boostTier, this.spin)
      : this.rate;
  }
  get critical() {
    return (
      this.rank > 0 &&
      this.volleyIndex > 0 &&
      this.volleyIndex % tuning(this.rank).critEvery === 0
    );
  }
  restart() {
    Object.assign(
      this,
      new Game(this.profile, !this.mirrored, this.journal.save),
      { effect: this.effect },
    );
  }
  borrowed = false;
  get interval() {
    return Math.max(0, weapons[this.weapon].interval - this.boostTier);
  }
  volleyIndex = 0;
  special = false;
  charges = 0;
  waveCoins = 0;
  constructor(
    profile = new Profile(),
    mirrored = false,
    save = readSave(null),
  ) {
    this.journal = startSector(1, save);
    this.mirrored = mirrored;
    this.lines = this.director.shardLines(mirrored);
    this.x = this.target = this.enemyX;
    this.profile = profile;
    this.count += BigInt(profile.levels.squad);
    this.rate += profile.levels.speed / 2;
    this.weapon = this.startingWeapon = profile.equipped;
    if (isTech(this.weapon)) this.rank = profile.buildings[this.weapon];
  }

  tick = 0;
  failed = 0;
  count = START_COUNT;
  temporary = 0n;
  bestMultiplier = 4n;
  rate = START_RATE;
  x: number;
  target: number;
  fire = 120;
  kills = 0;
  losses = 0n;
  enemies: Enemy[] = [];
  gates: Gate[] = [];
  rules = this.director.combat;
  effect: Effect = () => {};
  spawn(
    boss = false,
    offset = 0,
    charged = false,
    center = this.enemyX,
    vanguard = false,
  ) {
    const d = this.rules,
      w = boss ? 1 : d.width,
      hp = boss ? d.bossHP : d.hp;
    for (let i = 0; i < w; i++) {
      const armored = vanguard && (i === 1 || i === w - 2);
      const health = armored ? armor.hp * hp : hp;
      this.enemies.push({
        x: center + (center < 0.5 ? 1 : -1) * 0.42 * ((i + 0.5) / w - 0.5),
        progress: offset,
        speed: 1 / (boss ? bossTravel : redTravel),
        hp: health,
        max: health,
        armored,
        boss,
        explosive: charged && !boss && i === Math.floor(w / 2),
      });
    }
  }
  schedule(end = this.distance + this.stage.speed / HZ) {
    const due = (at: number) => this.distance <= at && at < end;
    if (due(0))
      for (let j = 5; j > 0; j--)
        this.spawn(false, j * 0.054, j === 3 || j === 2);
    for (const [i, at] of this.rows.entries())
      if (due(at)) {
        const pair = i >= 4 && i % 4 === 0;
        this.spawn(
          false,
          0,
          pair,
          this.sideAt(at),
          this.director.armoredRow(i),
        );
        this.spawn(false, -0.054, pair, this.sideAt(at));
      }
    for (const line of this.lines)
      if (due(line.at - shardLead)) {
        for (let k = -1; k <= 1; k++)
          this.shards.push({ at: line.at + k * 0.8, x: line.x });
      }
    if (due(finishRunway)) {
      for (let i = 0; i < 3; i++)
        this.pickups.push({
          at: finishRunway + 2 + i * 2.7,
          x: i === 1 ? 0.75 : 0.25,
        });
    }
    if (due(weaponBeat)) {
      const offer = isTech(this.startingWeapon)
        ? this.startingWeapon
        : this.startingWeapon === "rifle"
          ? this.wave % 2
            ? "pulse"
            : "rocket"
          : this.startingWeapon === "pulse"
            ? "rocket"
            : "pulse";
      const gate = new Gate(4, this.count, offer, this.gateX);
      gate.age = 120;
      this.gates.push(gate);
    }
    if (due(escortAt)) {
      this.spawn(false, 0, false, this.enemyX, true);
      this.spawn(false, -0.054);
    }
    if (due(bossAt)) this.spawn(true);
    for (const at of this.flanks)
      if (due(at)) {
        const side = 1 - this.sideAt(bossAt);
        this.spawn(false, 0, false, side, this.wave >= 2);
        this.spawn(false, -0.054, false, side);
      }
    const kind = gateBeats.findIndex(due);
    if (kind >= 0) {
      const gate = new Gate(
        kind,
        this.count,
        undefined,
        1 - this.sideAt(gateBeats[kind]),
      );
      if (kind === 0) gate.age = 144;
      this.gates.push(gate);
    }
  }
  volley() {
    const g = this.aimGate,
      first = this.frontEnemy;
    const p = g?.progress ?? first?.progress;
    const weapon = weapons[this.weapon];
    if (!g && first) {
      this.volleyIndex++;
      if (this.weapon === "minigun")
        this.spin = Math.min(
          this.spin + 1,
          tuning(this.rank).rpmBonus + this.boostTier,
        );
    } else this.spin = 0;
    this.special =
      !g &&
      !!first &&
      weapon.interval > 0 &&
      this.volleyIndex % this.interval === 0;
    this.effect("fire", this.x, p ?? -0.24, visible(this.count));
    if (g) {
      const old = g.tier;
      g.charge(this.count);
      if (old !== g.tier) this.effect("pop", g.x, g.progress, 1);
      return;
    }

    if (!first) return;
    const boosted = this.charges > 0;
    if (boosted) this.charges--;
    const pending: Enemy[] = [];
    const hit = (target: Enemy, amount: bigint) => {
      if (!target.hp) return;
      target.hp = amount >= target.hp ? 0n : target.hp - amount;
      if (target.hp) {
        this.effect("impact", target.x, target.progress, target.boss ? 5 : 2);
        return;
      }
      this.kills++;
      this.profile.stats.kills++;
      if (target.boss) this.profile.stats.bosses++;
      const earned = target.boss ? reward.boss : reward.regular;
      this.waveCoins += earned;
      this.profile.coins = Math.min(
        Number.MAX_SAFE_INTEGER,
        this.profile.coins + earned,
      );
      this.effect("hit", target.x, target.progress, target.boss ? 20 : 3);
      if (target.explosive) {
        this.award("crate");
        pending.push(target);
      }
    };
    // Dead targets are marked immediately so overlapping blasts never score twice.
    const splash = (origin: Enemy, rocket: boolean) => {
      const radius = rocket
        ? blast.rocket
        : this.special && this.weapon === "rocket"
          ? blast.rocket
          : blast.tank;
      this.effect("blast", origin.x, origin.progress, radius);
      for (const target of this.enemies) {
        if (
          !target.hp ||
          target.boss ||
          target === origin ||
          distanceSquared(origin, target) > radius * radius
        )
          continue;
        hit(
          target,
          rocket && !target.explosive ? (target.max + 1n) / 2n : target.hp,
        );
      }
    };
    const special = this.special ? this.weapon : "rifle";
    if (special === "pulse") {
      let closest: Enemy | undefined,
        range = blast.arc ** 2;
      for (const e of this.enemies) {
        if (!e.explosive || !e.hp) continue;
        const d = distanceSquared(first, e);
        if (d <= range && (!closest || d < range)) {
          range = d;
          closest = e;
        }
      }
      if (closest) {
        this.effect("arc", closest.x, closest.progress, 1);
        hit(closest, closest.hp);
      }
    }
    if (special === "rocket") splash(first, true);
    let damage = this.count + (this.special ? this.count / weapon.divisor : 0n);
    if (this.critical) {
      damage += this.count / 2n;
      this.effect("crit", first.x, first.progress, 1);
    }
    if (special === "laser" || special === "tesla") {
      const laser = special === "laser",
        spec = tuning(this.rank);
      let left = laser ? spec.pierce : spec.links;
      const visited = new Set<Enemy>();
      let origin = first;
      // Beam visits consecutive ranks. Lightning jumps to the closest fresh target.
      while (left--) {
        let next: Enemy | undefined,
          best = Infinity;
        for (const e of this.enemies) {
          if (!e.hp || visited.has(e) || !sameLane(e.x, this.x)) continue;
          if (laser) {
            next = e;
            break;
          }
          const d = distanceSquared(origin, e);
          if (d < best && d <= 9) {
            best = d;
            next = e;
          }
        }
        if (!next) break;
        visited.add(next);
        this.effect(
          laser ? "beam" : "link",
          next.x,
          next.progress,
          visited.size,
        );
        hit(next, 1n + (this.count * BigInt(this.rank + 1)) / 16n);
        origin = next;
      }
    }
    if (boosted) damage += this.count / overdrive.divisor;
    let processed = 0;
    function resolve() {
      while (processed < pending.length) splash(pending[processed++], false);
    }
    resolve();
    for (const target of this.enemies) {
      if (!damage) break;
      if (!target.hp || !sameLane(target.x, this.x)) continue;
      const spent = damage < target.hp ? damage : target.hp;
      hit(target, spent);
      damage -= spent;
      resolve();
    }
    if (processed >= 2) {
      this.profile.stats.chains++;
      this.charges = overdrive.charges;
      this.effect("cascade", pending[0].x, pending[0].progress, processed);
    }
  }
  step() {
    if (this.failed) {
      if (!--this.failed) this.restart();
      return;
    }
    if (this.shield) this.shield--;
    if (this.burstQueued) {
      this.shield = 3 * HZ;
      this.charge = 0;
      this.burstQueued = false;
      this.award("glass");
      this.effect("shield", this.x, 1, 1);
    }
    const previousX = this.x;
    if (this.switchTicks) this.switchTicks--;
    const dx = runner.horizontalSpeed / HZ;
    const candidate =
      this.x + Math.max(-dx, Math.min(dx, this.target - this.x));
    if (sameLane(candidate, this.x) || !this.switchTicks) {
      this.x = candidate;
      if (!sameLane(this.x, previousX))
        this.switchTicks = Math.max(
          1,
          Math.round(runner.switchCooldown * HZ) - this.perks.cooldownReduction,
        );
    }
    const delta = this.stage.speed / HZ;
    this.schedule(this.distance + delta);
    const previousDistance = this.distance;
    this.distance += delta;
    if (previousDistance < bossAt && this.distance >= bossAt)
      this.cleanPeak = this.combo > 0;
    if (previousDistance < finishRunway && this.distance >= finishRunway) {
      if (this.cleanPeak) this.award("clean");
      this.shield = 0;
    }
    for (const g of this.gates) g.age += (delta * 360) / gateTravel;
    for (const e of this.enemies) e.progress += delta * e.speed;
    if (this.spin && (this.aimGate || !this.frontEnemy)) this.spin = 0;
    if (this.fire < 120) this.fire += 2 * this.combatRate;
    if (this.fire >= 120) {
      this.fire -= 120;
      this.volley();
    }
    const gate = this.gates[0];
    if (
      gate &&
      (gate.age >= 360 ||
        (!sameLane(previousX, gate.x) &&
          sameLane(this.x, gate.x) &&
          gate.age >= 351))
    ) {
      this.gates.shift();
      if (sameLane(this.x, gate.x)) {
        const before = this.count,
          rate = this.rate;
        const n = gate.tier + 1;
        if (gate.weapon) {
          this.weapon = gate.weapon;
          this.borrowed = true;
          this.weaponTier = gate.tier;
          this.volleyIndex = 0;
        } else if (gate.kind === 3) {
          // Only the strongest tier applies. Never multiply the bonus itself
          // or replace temporary soldiers already lost to breaches.
          const next = gate.multiplierQuarters;
          if (next > this.bestMultiplier) {
            const permanent = this.count - this.temporary;
            const bonus =
              (permanent * next) / 4n - (permanent * this.bestMultiplier) / 4n;
            this.bestMultiplier = next;
            this.temporary += bonus;
            this.count += bonus;
          }
        } else if (gate.kind === 2)
          this.rate = Math.min(MAX_RATE, this.rate + n / 2);
        else this.count += BigInt(n * (gate.kind + 1));
        const gain = this.count - before;
        const detail = gate.weapon
          ? gate.label
          : gate.kind === 2
            ? this.rate === rate
              ? "MAX RATE"
              : "+" + (this.rate - rate) + " VOLLEYS/S"
            : "+" +
              gain +
              (gate.kind === 3
                ? " THIS SECTOR"
                : gain === 1n
                  ? " SOLDIER"
                  : " SOLDIERS");
        this.profile.stats.gates++;
        this.combo++;
        this.award("graze");
        if (gate.tier === 2) this.award("drone");
        this.effect("claim", this.x, 1, n, detail);
      }
    }
    let kept = 0,
      loss = 0n;
    for (const e of this.enemies) {
      if (!e.hp) continue;
      if (e.progress >= 1 - 1e-9) {
        if (e.boss)
          loss += this.shield ? (e.hp + 19n) / 20n : (e.hp + 9n) / 10n;
        else if (!this.shield) loss += e.armored ? armor.breach : 1n;
      } else this.enemies[kept++] = e;
    }
    this.enemies.length = kept;
    while (this.shards.length && this.shards[0].at <= this.distance) {
      const shard = this.shards.shift()!;
      if (Math.abs(shard.x - this.x) <= this.perks.pull) {
        this.collect(this.shield ? 2 : 1);
        this.effect("shard", shard.x, 1, 1);
      }
    }
    while (this.pickups.length && this.pickups[0].at <= this.distance) {
      const coin = this.pickups.shift()!;
      if (sameLane(this.x, coin.x)) {
        this.profile.coins = Math.min(
          Number.MAX_SAFE_INTEGER,
          this.profile.coins + 5,
        );
        this.waveCoins += 5;
        this.effect("pickup", coin.x, 1, 5);
      }
    }

    if (loss) {
      this.combo = 0;
      if (this.stage.phase === "peak") this.cleanPeak = false;
      this.effect("loss", this.x, 1, Number(loss));
      this.losses += loss;
      this.temporary = this.temporary > loss ? this.temporary - loss : 0n;
      this.count = this.count > loss ? this.count - loss : 0n;
    }
    this.tick++;
    if (!this.count) this.failed = HZ;
    else if (this.distance >= LENGTH) {
      if (this.borrowed) {
        this.weapon = this.startingWeapon;
        this.weaponTier = 0;
        this.borrowed = false;
        this.volleyIndex = 0;
      }
      this.count -= this.temporary;
      this.charges = 0;
      this.temporary = 0n;
      this.bestMultiplier = 4n;
      this.waveCoins = this.tick = this.kills = 0;
      this.losses = 0n;
      this.profile.stats.sectors++;
      const choice = this.choices[this.x < 0.5 ? 0 : 1];
      this.stacks = stack(this.stacks, choice);
      this.director = new StageCrescendoDirector(this.wave + 1);
      this.journal = startSector(this.wave, this.journal.save);
      this.distance = 0;
      this.rows = this.director.rows();
      this.flanks = this.director.flankDistances;
      this.lines = this.director.shardLines(this.mirrored);
      this.rules = this.director.combat;
      this.effect("finish", 0.5, 1, this.wave, mods[choice].name);
    }
  }
}
