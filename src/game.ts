import { Profile, weapons, reward, type Weapon } from "./progression.ts";
export const HZ = 60,
  WAVE = 30 * HZ;
export const visible = (count: bigint) => Number(count > 40n ? 40n : count);
export const clamp = (x: number) => Math.min(0.9, Math.max(0.1, x));
const START_COUNT = 8n,
  START_RATE = 4,
  MAX_RATE = 10;
const MULTIPLIER_QUARTERS = [6n, 7n, 8n] as const;

// Benchmark a tier-one claim on both additions and the rate gate each wave.
// Ignore temporary reinforcements and actual player choices.
export function expectedDps(wave: number) {
  return (
    (START_COUNT + 6n * BigInt(wave)) *
    BigInt(Math.min(MAX_RATE, START_RATE + wave))
  );
}
export function difficulty(k: number) {
  const dps = expectedDps(k + 1);
  // Calibrate the unboosted firing window to the original 321 HP opener.
  const base = expectedDps(1);
  const width = Math.min(12, 5 + Math.floor(k / 2));
  // Two ranks per second approach the benchmark DPS as waves advance.
  const sustainableHP =
    (dps * BigInt(Math.min(110, 80 + 4 * k))) / BigInt(200 * width);
  const redHP = (4n * 3n ** BigInt(k) + 2n ** BigInt(k) - 1n) / 2n ** BigInt(k);
  return {
    width,
    hp: redHP < sustainableHP ? redHP : sustainableHP,
    bossHP:
      (321n * dps * BigInt(Math.min(235, 100 + 19 * k)) + base * 100n - 1n) /
      (base * 100n),
    travel: Math.max(165, 335 - 18 * k),
    bossTravel: Math.max(300, 480 - 21 * k),
  };
}
export type Enemy = {
  x: number;
  progress: number;
  speed: number;
  hp: bigint;
  max: bigint;
  boss: boolean;
  explosive: boolean;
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
  [6, 12],
  [6, 17],
  [6, 12, 17],
];
const enemySides = [0.25, 0.75, 0.75, 0.25, 0.75, 0.25, 0.25, 0.75];
export class Game {
  mirrored: boolean;
  enemyLane(wave: number) {
    const center = enemySides[(wave - 1) % enemySides.length];
    return this.mirrored ? 1 - center : center;
  }
  get enemyX() {
    const start = this.enemyLane(this.wave);
    const beats = switches[(this.wave - 1) % switches.length];
    let x = start;
    for (const beat of beats) if (this.tick >= beat * HZ) x = 1 - x;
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
  borrowed = false;
  get interval() {
    return weapons[this.weapon].interval - this.weaponTier;
  }
  volleyIndex = 0;
  special = false;
  charges = 0;
  waveCoins = 0;
  constructor(profile = new Profile(), mirrored = false) {
    this.mirrored = mirrored;
    this.x = this.target = this.enemyX;
    this.profile = profile;
    this.count += BigInt(profile.levels.squad);
    this.rate += profile.levels.speed / 2;
    this.weapon = this.startingWeapon = profile.equipped;
  }
  wave = 1;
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
  rules = difficulty(0);
  effect: Effect = () => {};
  spawn(boss = false, offset = 0, charged = false) {
    const d = this.rules,
      w = boss ? 1 : d.width,
      hp = boss ? d.bossHP : d.hp,
      center = this.enemyX;
    for (let i = 0; i < w; i++)
      this.enemies.push({
        x: center + (center < 0.5 ? 1 : -1) * 0.42 * ((i + 0.5) / w - 0.5),
        progress: offset,
        speed: 1 / (boss ? d.bossTravel : d.travel),
        hp,
        max: hp,
        boss,
        explosive: charged && !boss && i === Math.floor(w / 2),
      });
  }
  schedule() {
    const t = this.tick / HZ;
    if (!Number.isInteger(t)) return;
    if (t === 0)
      for (let j = 5; j > 0; j--)
        this.spawn(false, j * 0.054, j === 3 || j === 2);
    if (t < 20 && (t % 2 === 0 || (t >= 5 && t < 18))) {
      const pair = t === 6 || t === 10 || t === 14;
      this.spawn(false, 0, pair);
      this.spawn(false, -0.054, pair);
    }
    if (t === 4) {
      const offer =
        this.startingWeapon === "rifle"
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
    if (t === 20) this.spawn(true);
    const kind = [0, 6, 12, 17].indexOf(t);
    if (kind >= 0) {
      const gate = new Gate(kind, this.count, undefined, this.gateX);
      if (kind === 0) gate.age = 144;
      this.gates.push(gate);
    }
  }
  volley() {
    const g = this.aimGate,
      first = this.frontEnemy;
    const p = g?.progress ?? first?.progress;
    const weapon = weapons[this.weapon];
    this.special =
      !g &&
      !!first &&
      weapon.interval > 0 &&
      ++this.volleyIndex % this.interval === 0;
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
      const earned = target.boss ? reward.boss : reward.regular;
      this.waveCoins += earned;
      this.profile.coins = Math.min(
        Number.MAX_SAFE_INTEGER,
        this.profile.coins + earned,
      );
      this.effect("hit", target.x, target.progress, target.boss ? 20 : 3);
      if (target.explosive) pending.push(target);
    };
    // Dead targets are marked immediately so overlapping blasts never score twice.
    const splash = (origin: Enemy, rocket: boolean) => {
      const radius = rocket ? blast.rocket : blast.tank;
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
      this.charges = overdrive.charges;
      this.effect("cascade", pending[0].x, pending[0].progress, processed);
    }
  }
  step() {
    if (this.failed) {
      if (!--this.failed)
        Object.assign(this, new Game(this.profile, !this.mirrored), {
          effect: this.effect,
        });
      return;
    }
    const previousX = this.x;
    this.x += (this.target - this.x) * 0.31;
    if (Math.abs(this.target - this.x) < 0.0001) this.x = this.target;
    this.schedule();
    for (const g of this.gates) g.age++;
    for (const e of this.enemies) e.progress += e.speed;
    if (this.fire < 120) this.fire += 2 * this.rate;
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
                ? " THIS WAVE"
                : gain === 1n
                  ? " SOLDIER"
                  : " SOLDIERS");
        this.effect("claim", this.x, 1, n, detail);
      }
    }
    let kept = 0,
      loss = 0n;
    for (const e of this.enemies) {
      if (!e.hp) continue;
      if (e.progress >= 1 - 1e-9) loss += e.boss ? (e.hp + 9n) / 10n : 1n;
      else this.enemies[kept++] = e;
    }
    this.enemies.length = kept;
    if (loss) {
      this.effect("loss", this.x, 1, Number(loss));
      this.losses += loss;
      this.temporary = this.temporary > loss ? this.temporary - loss : 0n;
      this.count = this.count > loss ? this.count - loss : 0n;
    }
    if (!this.count) this.failed = HZ;
    else if (++this.tick === WAVE) {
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
      this.rules = difficulty(this.wave++);
    }
  }
}
