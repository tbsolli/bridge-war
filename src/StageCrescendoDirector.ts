// World distances run along the bridge. X and lateral sizes are deck fractions.
export const HZ = 60;
export const LENGTH = 120;
export const runner = Object.freeze({
  horizontalSpeed: 2.94,
  switchCooldown: 0.1,
  halfWidth: 0.085,
  halfDepth: 0.24,
  airtime: 0.75,
  peakHeight: 1.85,
  recovery: 0.25,
});
export type Motion = { [K in keyof typeof runner]: number };
export type Player = {
  x: number;
  switchRemaining: number;
  jumpReadyIn: number;
};
export const modifiers = [
  "raised rails",
  "wide rails",
  "deep rails",
  "reverse chains",
] as const;
export const caps = { speed: 4.66, density: 1.34 } as const;
export type Rail = {
  kind: "laser" | "drone" | "hover";
  at: number;
  x: number;
  height: number;
  halfWidth: number;
  halfDepth: number;
  peak: boolean;
};
// A drone patrols inside its validated swept envelope.
export function silhouette(r: Rail, distance: number) {
  const patrol = r.kind === "drone" ? 0.055 : 0;
  return {
    x: r.x + patrol * Math.sin((r.at - distance) * 1.6),
    halfWidth: r.halfWidth - patrol,
  };
}
export const jumpHeight = (t: number, m: Motion = runner) =>
  Math.max(0, 4 * m.peakHeight * (t / m.airtime) * (1 - t / m.airtime));
const smooth = (v: number) => v * v * (3 - 2 * v);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const buildEnd = 0.65,
  peakEnd = 0.92;
export const bossAt = buildEnd * LENGTH;
export const finishRunway = peakEnd * LENGTH;
export const gateBeats = [0, 22, 44, 66] as const;
export const weaponBeat = 14;
export const gateTravel = 20;
export const bossTravel = 31;
export const redTravel = 19;
export const railLead = 12;
const rowSpacing = 4.6;

export const START_COUNT = 8n,
  START_RATE = 4,
  MAX_RATE = 10;
// Benchmark a tier-one claim on both additions and the rate gate each wave.
// Ignore temporary reinforcements and actual player choices.
export function expectedDps(wave: number) {
  return (
    (START_COUNT + 6n * BigInt(wave)) *
    BigInt(Math.min(MAX_RATE, START_RATE + wave))
  );
}
export function difficulty(k: number) {
  return new StageCrescendoDirector(k + 1).combat;
}
function combatBudget(k: number, speed: number, density: number) {
  const dps = expectedDps(k + 1);
  // Calibrate the unboosted firing window to the original 321 HP opener.
  const base = expectedDps(1);
  const width = Math.min(12, 5 + Math.floor(k / 2));
  // Bound HP per second even when density and speed compound together.
  const intervalMs = Math.floor(
    1000 * Math.min(1, rowSpacing / (density * speed)),
  );
  const sustainableHP =
    (dps * BigInt(Math.min(110, 80 + 4 * k) * intervalMs)) /
    BigInt(200000 * width);
  const redHP =
    k >= 12
      ? sustainableHP
      : (4n * 3n ** BigInt(k) + 2n ** BigInt(k) - 1n) / 2n ** BigInt(k);
  return {
    width,
    hp: redHP < sustainableHP ? redHP : sustainableHP,
    bossHP:
      (321n * dps * BigInt(Math.min(235, 100 + 19 * k)) + base * 100n - 1n) /
      (base * 100n),
  };
}
export class StageCrescendoDirector {
  readonly stageIndex: number;
  readonly baselineSpeed: number;
  readonly baselineDensity: number;
  readonly activeModifiers: readonly string[];
  constructor(stageIndex = 1) {
    if (!Number.isSafeInteger(stageIndex) || stageIndex < 1)
      throw new RangeError("Stages start at 1");
    this.stageIndex = stageIndex;
    const growth = 1.1 ** (stageIndex - 1);
    this.baselineSpeed = Math.min(caps.speed, 3.5 * growth);
    this.baselineDensity = Math.min(caps.density, growth);
    this.activeModifiers = Object.freeze(modifiers.slice(0, stageIndex - 1));
  }
  get combat() {
    return combatBudget(
      this.stageIndex - 1,
      this.baselineSpeed,
      this.baselineDensity,
    );
  }
  sample(distance: number) {
    const p = clamp01(distance / LENGTH);
    const phase = p < buildEnd ? "build" : p < peakEnd ? "peak" : "breather";
    const u =
      phase === "build"
        ? p / buildEnd
        : phase === "peak"
          ? (p - buildEnd) / (peakEnd - buildEnd)
          : (p - peakEnd) / (1 - peakEnd);
    const tension =
      phase === "build"
        ? 0.18 + 0.49 * u
        : phase === "peak"
          ? 0.68 + 0.32 * smooth(u)
          : 1 - 0.92 * smooth(u);
    const intensity =
      phase === "build"
        ? 0.18 * u
        : phase === "peak"
          ? 0.18 + 0.12 * smooth(u)
          : 0.3 - 0.34 * smooth(u);
    return {
      stageIndex: this.stageIndex,
      stageProgress: p,
      phase,
      tension,
      speed: this.baselineSpeed * (1 + intensity),
      density:
        phase === "breather" ? 0 : this.baselineDensity * (1 + intensity),
      activeModifiers: this.activeModifiers,
    } as const;
  }
  // Conservative proof for the entire contact interval. At minimum speed
  // the hitbox takes longest to clear. At maximum speed recovery is shortest.
  validChunk(
    r: Rail,
    previous: Rail | undefined,
    distance: number,
    player: Player,
    m: Motion = runner,
  ) {
    const fastest = this.baselineSpeed * 1.3,
      slowest = this.baselineSpeed;
    const reach = r.halfDepth + m.halfDepth;
    const pad = 2 / HZ;
    const safeX = 1 - r.x;
    const move =
      player.switchRemaining + Math.abs(player.x - safeX) / m.horizontalSpeed;
    if (!(
      m.horizontalSpeed > 0 &&
      m.airtime > 0 &&
      m.peakHeight > 0 &&
      r.height > 0 &&
      r.at + reach < finishRunway &&
      Math.abs(safeX - r.x) > m.halfWidth + r.halfWidth
    ))
      return false;
    const halfContact = reach / slowest + pad;
    if (jumpHeight(m.airtime / 2 - halfContact, m) < r.height + 0.05)
      return false;
    if (
      (r.at - distance - reach) / fastest <
      Math.max(player.jumpReadyIn + m.airtime / 2, move) + pad
    )
      return false;
    if (previous) {
      const gap = r.at - previous.at;
      if (r.peak && previous.peak && gap <= fastest * m.airtime) return false;
      const between =
        (gap - reach - previous.halfDepth - m.halfDepth) / fastest;
      if (
        between <
        Math.max(
          m.airtime + m.recovery,
          m.switchCooldown + 0.8 / m.horizontalSpeed,
        ) +
          pad
      )
        return false;
    }
    return true;
  }
  // Contact distances, independent of frames and RNG. Each rail is a chunk.
  rails(mirrored = false) {
    const result: Rail[] = [];
    const has = (i: number) => this.activeModifiers.includes(modifiers[i]);
    for (const peak of [false, true]) {
      let at = peak ? 81 : 17;
      const end = peak ? finishRunway - 1 : 72;
      for (let n = 0; at < end; n++) {
        const alternate =
          (n + this.stageIndex + Number(mirrored) + Number(peak && has(3))) % 2;
        const kind = (["laser", "drone", "hover"] as const)[
          (n + this.stageIndex + Number(peak)) % 3
        ];
        const r = {
          kind,
          at,
          peak,
          x: alternate ? 0.25 : 0.75,
          height: (peak ? 0.98 : 0.7) + (has(0) ? 0.21 : 0),
          halfWidth: has(1) ? 0.235 : 0.205,
          halfDepth: has(2) ? 0.35 : 0.24,
        };
        const prev = result.at(-1);
        if (
          this.validChunk(r, prev, at - railLead, {
            x: 0.5,
            switchRemaining: 0,
            jumpReadyIn: 0,
          })
        )
          result.push(r);
        const spacing = (peak ? 11.4 : 17) / this.sample(at).density;
        at += Math.max(spacing, 8);
      }
    }
    return result;
  }
  rows() {
    const rows = [0, 7, 14];
    for (let at = 18; at < 71; at += rowSpacing / this.sample(at).density)
      rows.push(at);
    return rows;
  }
}
