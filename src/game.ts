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
};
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
  type: "impact" | "hit" | "claim" | "loss" | "fire" | "pop",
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
  spawn(boss = false, offset = 0) {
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
      });
  }
  schedule() {
    const t = this.tick / HZ;
    if (!Number.isInteger(t)) return;
    if (t === 0) for (let j = 5; j > 0; j--) this.spawn(false, j * 0.054);
    if (t < 20 && (t % 2 === 0 || (t >= 6 && t < 16))) {
      this.spawn();
      this.spawn(false, -0.054);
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
    let damage = this.count + (this.special ? this.count / weapon.divisor : 0n);
    for (const e of this.enemies) {
      if (!damage) break;
      const spent = damage < e.hp ? damage : e.hp;
      damage -= spent;
      e.hp -= spent;
      if (e.hp) this.effect("impact", e.x, e.progress, e.boss ? 5 : 2);
      if (!e.hp) {
        this.kills++;
        const earned = e.boss ? reward.boss : reward.regular;
        this.waveCoins += earned;
        this.profile.coins = Math.min(
          Number.MAX_SAFE_INTEGER,
          this.profile.coins + earned,
        );
        this.effect("hit", e.x, e.progress, e.boss ? 20 : 3);
      }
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
      this.temporary = 0n;
      this.bestMultiplier = 4n;
      this.waveCoins = this.tick = this.kills = 0;
      this.losses = 0n;
      this.rules = difficulty(this.wave++);
    }
  }
}
