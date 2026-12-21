export const weapons = {
  minigun: { interval: 0, divisor: 1n },
  laser: { interval: 5, divisor: 2n },
  tesla: { interval: 6, divisor: 3n },
  rifle: { interval: 0, divisor: 1n },
  pulse: { interval: 5, divisor: 2n },
  rocket: { interval: 8, divisor: 1n },
};
function shotDescription(key: Weapon) {
  const { interval, divisor } = weapons[key];
  return (
    interval +
    "th shot +" +
    100 / Number(divisor) +
    "% · " +
    (key === "pulse" ? "Arc" : "Blast")
  );
}
export const items = {
  squad: {
    name: "Recruits",
    detail: "+1 starting soldier",
    prices: [80, 220, 480],
  },
  speed: {
    name: "Rapid fire",
    detail: "+0.5 starting volleys/s",
    prices: [150, 420],
  },
  rifle: { name: "Service rifle", detail: "Standard rounds", prices: [] },
  pulse: {
    name: "Pulse rifle",
    detail: shotDescription("pulse"),
    prices: [320],
  },
  rocket: {
    name: "Rocket launcher",
    detail: shotDescription("rocket"),
    prices: [650],
  },
} as const;
export type Item = keyof typeof items;
export type Weapon = keyof typeof weapons;
export const facilities = {
  minigun: {
    name: "Foundry",
    gun: "Minigun",
    color: "#ffac53",
    requires: 0,
    prices: [8, 18, 34, 60, 100],
  },
  laser: {
    name: "Prism lab",
    gun: "Laser",
    color: "#4ff4ff",
    requires: 1,
    prices: [24, 35, 60, 95, 150],
  },
  tesla: {
    name: "Storm tower",
    gun: "Chain lightning",
    color: "#ca97ff",
    requires: 3,
    prices: [45, 60, 95, 150, 220],
  },
} as const;
export type Tech = keyof typeof facilities;
export const techs = Object.keys(facilities) as Tech[];
export function isTech(id: unknown): id is Tech {
  return techs.some((key) => key === id);
}
export const stats = { kills: 0, bosses: 0, gates: 0, sectors: 0, chains: 0 };
export const medals = [
  ["First blood", "kills", 25, 30],
  ["Gate runner", "gates", 5, 50],
  ["Chain reaction", "chains", 3, 65],
  ["Giant killer", "bosses", 1, 80],
  ["District chief", "builds", 3, 120],
  ["Skyway ace", "sectors", 10, 180],
  ["Grid breaker", "kills", 5000, 250],
  ["High voltage", "chains", 100, 300],
  ["Titan hunter", "bosses", 50, 450],
  ["City architect", "builds", 15, 750],
] as const;
export function tuning(rank: number) {
  return {
    rpmBonus: 2 + rank,
    pierce: 2 + rank,
    links: 2 + rank,
    critEvery: 13 - rank,
  };
}
export function description(id: Tech, rank: number) {
  const t = tuning(rank);
  return id === "minigun"
    ? "Spin up +" + t.rpmBonus + "/s"
    : id === "laser"
      ? "Pierce " + t.pierce + " targets"
      : "Arc to " + t.links + " targets";
}
export const reward = { regular: 1, boss: 40 };
export class Profile {
  coins = 0;
  buildings: Record<Tech, number> = { minigun: 0, laser: 0, tesla: 0 };
  stats = { ...stats };
  claimed: number[] = [];
  get builds() {
    return techs.reduce((n, k) => n + this.buildings[k], 0);
  }
  available(earned: number) {
    const spent = techs.reduce(
      (sum, id) =>
        sum +
        facilities[id].prices
          .slice(0, this.buildings[id])
          .reduce<number>((a, b) => a + b, 0),
      0,
    );
    return Math.max(0, earned - spent);
  }
  build(id: Tech, earned: number) {
    const f = facilities[id],
      cost = f.prices[this.buildings[id]];
    if (
      !Number.isSafeInteger(earned) ||
      cost === undefined ||
      this.builds < f.requires ||
      this.available(earned) < cost
    )
      return false;
    this.buildings[id]++;
    this.equipped = id;
    return true;
  }
  equip(id: Tech) {
    if (!this.buildings[id] || this.equipped === id) return false;
    this.equipped = id;
    return true;
  }
  progress(i: number) {
    const [, key, goal] = medals[i];
    return Math.min(goal, key === "builds" ? this.builds : this.stats[key]);
  }
  ready(i: number) {
    return (
      !!medals[i] &&
      !this.claimed.includes(i) &&
      this.progress(i) === medals[i][2]
    );
  }
  claim(i: number) {
    if (!Number.isInteger(i) || !this.ready(i)) return false;
    this.claimed.push(i);
    this.coins = Math.min(Number.MAX_SAFE_INTEGER, this.coins + medals[i][3]);
    return true;
  }
  levels: Record<Item, number> = {
    squad: 0,
    speed: 0,
    rifle: 0,
    pulse: 0,
    rocket: 0,
  };
  equipped: Weapon = "rifle";
  static read(raw: string | null) {
    const profile = new Profile();
    if (!raw) return profile;
    try {
      const data = JSON.parse(raw);
      if (Number.isSafeInteger(data?.coins) && data.coins >= 0)
        profile.coins = data.coins;
      for (const id of Object.keys(items) as Item[]) {
        const level = data?.levels?.[id];
        if (
          Number.isInteger(level) &&
          level >= 0 &&
          level <= items[id].prices.length
        )
          profile.levels[id] = level;
      }
      for (const id of techs) {
        const rank = data?.buildings?.[id];
        if (
          Number.isInteger(rank) &&
          rank >= 0 &&
          rank <= facilities[id].prices.length
        )
          profile.buildings[id] = rank;
      }
      for (const key of Object.keys(stats) as (keyof typeof stats)[]) {
        const value = data?.stats?.[key];
        if (Number.isSafeInteger(value) && value >= 0)
          profile.stats[key] = value;
      }
      profile.claimed = medals.flatMap((_, i) =>
        Array.isArray(data?.claimed) && data.claimed.includes(i) ? [i] : [],
      );
      if (isTech(data?.equipped) && profile.buildings[data.equipped as Tech])
        profile.equipped = data.equipped;
      const weapon: unknown = data?.equipped;
      if ((weapon === "pulse" || weapon === "rocket") && profile.levels[weapon])
        profile.equipped = weapon;
    } catch {}
    return profile;
  }
  cost(id: Item): number | undefined {
    return items[id].prices[this.levels[id]];
  }
  select(id: Item) {
    const price = this.cost(id);
    if (price !== undefined) {
      if (this.coins < price) return false;
      this.coins -= price;
      this.levels[id]++;
    } else if (id === "speed" || id === "squad" || id === this.equipped)
      return false;
    if (id !== "speed" && id !== "squad") this.equipped = id;
    return true;
  }
}
