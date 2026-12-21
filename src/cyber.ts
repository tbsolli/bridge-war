// Rules only. Browser storage and presentation live outside the simulation.
export const districts = [
  { name: "Rain-slick Slate", sky: 0x183353, light: 0x38eafa, edge: 0x4d8db4 },
  { name: "Amber Foundry", sky: 0x512637, light: 0xffad39, edge: 0xc9612c },
  {
    name: "Ultraviolet Transit",
    sky: 0x321754,
    light: 0xda80ff,
    edge: 0x865ddf,
  },
  { name: "Dawn Rooftop", sky: 0x44657f, light: 0xffefb0, edge: 0xff978b },
] as const;
export const district = (stage: number) =>
  districts[(stage - 1) % districts.length];
export const mods = [
  {
    name: "Mag-Coil",
    detail: "Shard pull",
    step: 0.045,
    cap: 0.345,
    base: 0.165,
  },
  {
    name: "Ghost-Frame",
    detail: "Shard bonus",
    step: 0.25,
    cap: 3,
    base: 1,
  },
  { name: "Capacitor", detail: "Faster charge", step: 0.25, cap: 3, base: 1 },
  {
    name: "Shock-Boot",
    detail: "Faster switches",
    step: 1,
    cap: 5,
    base: 0,
  },
] as const;
export type Mod = 0 | 1 | 2 | 3;
export type Stacks = readonly [number, number, number, number];
const pairs: readonly (readonly [Mod, Mod])[] = [
  [0, 2],
  [1, 3],
  [2, 1],
  [3, 0],
  [0, 1],
  [2, 3],
];
export const portals = (stage: number) => pairs[(stage - 1) % pairs.length];
export function stack(s: Stacks, choice: Mod): Stacks {
  const copy: [number, number, number, number] = [...s];
  copy[choice]++;
  return copy;
}
export function bonuses(s: Stacks) {
  const value = (i: Mod) =>
    Math.min(mods[i].cap, mods[i].base + mods[i].step * s[i]);
  return {
    pull: value(0),
    multiplier: value(1),
    charge: value(2),
    cooldownReduction: value(3),
  };
}
// Keep original cosmetic IDs so previously earned kits stay unlocked.
export const contracts = [
  {
    id: "shards",
    label: "Collect 12 Data Shards",
    goal: 12,
    trail: "Glitch ribbon",
    visor: 0x00fbff,
    badge: "HEX",
  },
  {
    id: "graze",
    label: "Claim 3 gates",
    goal: 3,
    trail: "Amber ion wake",
    visor: 0xffac24,
    badge: "ION",
  },
  {
    id: "clean",
    label: "Keep a combo through peak",
    goal: 1,
    trail: "Monochrome scanline",
    visor: 0xffffff,
    badge: "ICE",
  },
  {
    id: "drone",
    label: "Claim 2 max-tier gates",
    goal: 2,
    trail: "Amber ion wake",
    visor: 0xffac24,
    badge: "ACE",
  },
  {
    id: "crate",
    label: "Detonate 4 tanks",
    goal: 4,
    trail: "Glitch ribbon",
    visor: 0x9e87ff,
    badge: "RAM",
  },
  {
    id: "glass",
    label: "Activate Overclock",
    goal: 1,
    trail: "Monochrome scanline",
    visor: 0xff66ca,
    badge: "NET",
  },
] as const;
type Key = (typeof contracts)[number]["id"];
export type Save = { shards: number; unlocked: Key[]; equipped?: Key };
export function readSave(raw: string | null): Save {
  try {
    const data = JSON.parse(raw ?? "{}");
    const unlocked = contracts
      .filter(
        (c) => Array.isArray(data?.unlocked) && data.unlocked.includes(c.id),
      )
      .map((c) => c.id);
    return {
      shards:
        Number.isSafeInteger(data?.shards) && data.shards >= 0
          ? data.shards
          : 0,
      unlocked,
      equipped: unlocked.includes(data?.equipped)
        ? data.equipped
        : unlocked.at(-1),
    };
  } catch {
    return { shards: 0, unlocked: [] };
  }
}
export const writeSave = (save: Save) => JSON.stringify(save);
export const goals = (sector: number) =>
  [0, 1, 2].map((i) => contracts[(i + sector - 1) % contracts.length]);
export const startSector = (sector: number, save: Save) => ({
  sector,
  save,
  progress: [0, 0, 0],
});
export type Journal = ReturnType<typeof startSector>;
export function record(j: Journal, key: Key, amount = 1): Journal {
  const list = goals(j.sector),
    i = list.findIndex((c) => c.id === key);
  let save = j.save;
  if (key === "shards")
    save = {
      ...save,
      shards: Math.min(Number.MAX_SAFE_INTEGER, save.shards + amount),
    };
  if (i < 0) return { ...j, save };
  const progress = j.progress.slice();
  progress[i] = Math.min(list[i].goal, progress[i] + amount);
  if (progress[i] === list[i].goal && !save.unlocked.includes(key)) {
    save = { ...save, unlocked: [...save.unlocked, key], equipped: key };
  }
  return { ...j, save, progress };
}
export const loadout = (save: Save) =>
  contracts.find((c) => c.id === save.equipped);
