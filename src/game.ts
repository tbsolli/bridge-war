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
  // Dense sections spawn two ranks per second. Reserve a quarter of
  // benchmark firing time for crossing lanes and upgrading gates.
  const sustainableHP = (dps * 3n) / BigInt(8 * width);
  const redHP = (3n ** BigInt(k + 1) + 2n ** BigInt(k) - 1n) / 2n ** BigInt(k);
  return {
    width,
    hp: redHP < sustainableHP ? redHP : sustainableHP,
    bossHP: (321n * dps + base - 1n) / base,
    travel: Math.max(180, 360 - 15 * k),
    bossTravel: Math.max(300, 480 - 15 * k),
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
  constructor(kind: number, count: bigint) {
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
export class Game {
  profile: Profile;
  weapon: Weapon;
  volleyIndex = 0;
  special = false;
  charges = 0;
  waveCoins = 0;
  constructor(profile = new Profile()) {
    this.profile = profile;
    this.count += BigInt(profile.levels.squad);
    this.rate += profile.levels.speed / 2;
    this.weapon = profile.equipped;
  }
  wave = 1;
  tick = 0;
  failed = 0;
  count = START_COUNT;
  temporary = 0n;
  bestMultiplier = 4n;
  rate = START_RATE;
  x = 0.25;
  target = 0.25;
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
      hp = boss ? d.bossHP : d.hp;
    for (let i = 0; i < w; i++)
      this.enemies.push({
        x: 0.04 + (0.42 * (i + 0.5)) / w,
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
    if (t < 20 && (t % 2 === 0 || (t >= 6 && t < 16))) {
      const pair = t === 6 || t === 10 || t === 14;
      this.spawn(false, 0, pair);
      this.spawn(false, -0.054, pair);
    }
    if (t === 20) this.spawn(true);
    const kind = [0, 6, 12, 17].indexOf(t);
    if (kind >= 0) {
      const gate = new Gate(kind, this.count);
      if (kind === 0) gate.age = 144;
      this.gates.push(gate);
    }
  }
  volley() {
    const right = this.x >= 0.5,
      g = this.gates[0];
    const p = right ? g?.progress : this.enemies[0]?.progress;
    const weapon = weapons[this.weapon];
    this.special =
      !right &&
      weapon.interval > 0 &&
      ++this.volleyIndex % weapon.interval === 0;
    this.effect("fire", this.x, p ?? -0.24, visible(this.count));
    if (right) {
      if (g) {
        const old = g.tier;
        g.charge(this.count);
        if (old !== g.tier) this.effect("pop", 0.75, g.progress, 1);
      }
      return;
    }
    const first = this.enemies.find((e) => e.hp > 0n);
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
      if (!target.hp) continue;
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
        Object.assign(this, new Game(this.profile), { effect: this.effect });
      return;
    }
    const wasLeft = this.x < 0.5;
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
      (gate.age >= 360 || (wasLeft && this.x >= 0.5 && gate.age >= 351))
    ) {
      this.gates.shift();
      if (this.x >= 0.5) {
        const before = this.count,
          rate = this.rate;
        const n = gate.tier + 1;
        if (gate.kind === 3) {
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
        const detail =
          gate.kind === 2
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
