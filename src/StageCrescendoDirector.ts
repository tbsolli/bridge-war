// World distances run along the bridge. X and lateral sizes are deck fractions.
export const HZ = 60;
export const LENGTH = 120;
export const runner = Object.freeze({
  horizontalSpeed: 2.94,
  switchCooldown: 0.1,
});
export const caps = { speed: 4.66, density: 1.34 } as const;
const smooth = (v: number) => v * v * (3 - 2 * v);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const buildEnd = 0.65,
  peakEnd = 0.92;
export const bossAt = buildEnd * LENGTH;
export const escortAt = bossAt - 4;
export const armor = { hp: 3n, breach: 2n };
export const finishRunway = peakEnd * LENGTH;
export const gateBeats = [0, 22, 44, 66] as const;
export const weaponBeat = 14;
export const gateTravel = 20;
export const bossTravel = 31;
export const redTravel = 19;
export const shardLead = 12;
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
      (321n * dps * BigInt(Math.min(565, 100 + 46 * k)) + base * 100n - 1n) /
      (base * 100n),
  };
}
export class StageCrescendoDirector {
  readonly stageIndex: number;
  readonly baselineSpeed: number;
  readonly baselineDensity: number;

  constructor(stageIndex = 1) {
    if (!Number.isSafeInteger(stageIndex) || stageIndex < 1)
      throw new RangeError("Stages start at 1");
    this.stageIndex = stageIndex;
    const growth = 1.1 ** (stageIndex - 1);
    this.baselineSpeed = Math.min(caps.speed, 3.5 * growth);
    this.baselineDensity = Math.min(caps.density, growth);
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
    } as const;
  }
  // Armored vanguards face the squad after the opening gates.
  armoredRow(index: number) {
    const stride = this.stageIndex < 2 ? 4 : this.stageIndex < 4 ? 3 : 2;
    return index >= 7 && (index - 7) % stride === 0;
  }
  get flankDistances() {
    return this.stageIndex < 3 ? [bossAt + 1] : [bossAt + 1, bossAt + 9];
  }
  shardLines(mirrored = false) {
    return [17, 33, 49, 63, 81, 91, 100, 108].map((at, i) => ({
      at,
      x: (i + this.stageIndex + Number(mirrored)) % 2 ? 0.25 : 0.75,
    }));
  }
  rows() {
    const rows = [0, 7, 14];
    for (let at = 18; at < 71; at += rowSpacing / this.sample(at).density)
      rows.push(at);
    return rows;
  }
}
