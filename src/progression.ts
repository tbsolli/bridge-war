export const weapons = {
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
export const reward = { regular: 1, boss: 40 };
export class Profile {
  coins = 0;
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
