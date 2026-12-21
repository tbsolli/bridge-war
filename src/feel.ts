import { overdrive, HZ, type Game, type Effect } from "./game.ts";
import { reward } from "./progression.ts";

export class Streak {
  total = 0;
  last = -Infinity;
  add(tick: number) {
    if (tick < this.last || tick - this.last > HZ) this.total = 0;
    this.last = tick;
    return ++this.total;
  }
  active(tick: number) {
    return tick >= this.last && tick - this.last <= HZ && this.total >= 5;
  }
}

export function combatFeedback(
  game: Game,
  project: (x: number, p: number, h?: number) => { x: number; y: number },
  reduced: MediaQueryList,
  playStep: (n: number) => void,
) {
  const byId = (id: string) => document.getElementById(id)!;
  const layer = byId("combat"),
    streak = byId("streak"),
    bonus = byId("bonus"),
    victory = byId("victory");
  const wallet = byId("wallet"),
    boss = byId("boss");
  const boost = byId("boost");
  const chain = new Streak();
  let coinIndex = 0,
    lastCoin = -Infinity,
    lastBeat = -Infinity;
  const coins = Array.from({ length: 12 }, () => {
    const c = document.createElement("span");
    c.className = "coin flying";
    layer.append(c);
    return c;
  });
  function bounce(node: HTMLElement) {
    if (reduced.matches) return;
    node.getAnimations().forEach((a) => a.cancel());
    node.animate(
      [{ scale: "1" }, { scale: "1.16", offset: 0.28 }, { scale: "1" }],
      210,
    );
  }
  function fly(x: number, p: number, large: boolean) {
    if (
      reduced.matches ||
      (!large && game.tick - lastCoin < 10 && game.tick >= lastCoin)
    )
      return;
    lastCoin = game.tick;
    const pt = project(x, p, 0.9);
    for (let j = 0; j < (large ? 6 : 1); j++) {
      const c = coins[coinIndex++ % coins.length];
      c.getAnimations().forEach((a) => a.cancel());
      const at = (x: number, y: number, scale: number) =>
        `translate(${x}cqw,${(y * 16) / 9}cqw) scale(${scale})`;
      c.animate(
        [
          { transform: at(pt.x, pt.y, 0.38), opacity: 0.85 },
          {
            transform: at(
              pt.x + Math.sin(j * 2) * 13,
              Math.max(9, pt.y - 7 - j),
              1,
            ),
            opacity: 1,
            offset: 0.3,
          },
          { transform: at(73, 6.4, 0.5), opacity: 0.9 },
        ],
        { duration: 430 + j * 36, easing: "ease-in" },
      );
    }
  }
  function toast(node: HTMLElement, text: string, ms: number) {
    node.textContent = text;
    node.getAnimations().forEach((a) => a.cancel());
    node.animate(
      reduced.matches
        ? [{ opacity: 1 }, { opacity: 1 }]
        : [
            { opacity: 0, scale: ".76" },
            { opacity: 1, scale: "1.08", offset: 0.12 },
            { opacity: 1, scale: "1", offset: 0.23 },
            { opacity: 1, offset: 0.78 },
            { opacity: 0, translate: "0 -2cqw" },
          ],
      ms,
    );
  }
  const onEvent: Effect = (type, x, p, n, detail) => {
    if (type === "hit") {
      const heavy = n >= 20;
      fly(x, p, heavy);
      if (heavy) {
        toast(victory, "BRUTE DOWN  +" + reward.boss + " COINS", 1450);
        bounce(wallet);
      } else {
        const k = chain.add(game.tick);
        if (
          (k === 5 || k % 10 === 0) &&
          (game.tick - lastBeat >= 12 || game.tick < lastBeat)
        ) {
          lastBeat = game.tick;
          bounce(streak);
          playStep(k);
        }
      }
    }
    if (type === "crit") {
      const node = byId("critical"),
        pt = project(x, p, 1);
      node.style.left = Math.max(18, Math.min(82, pt.x)) + "%";
      node.style.top = Math.max(23, pt.y - 6) + "%";
      toast(node, "CRIT +50%", 390);
    }
    if (type === "cascade") {
      const tag = byId("cascade");
      tag.style.left = x < 0.5 ? "28%" : "72%";
      toast(tag, "CHAIN ×" + n, 790);
    }
    if (type === "claim") {
      bonus.style.left = Math.max(23, Math.min(77, project(x, 1).x)) + "%";
      toast(bonus, detail ?? "", 950);
      bounce(byId("team"));
    }
    if (type === "impact" && n === 5) bounce(boss.querySelector("b")!);
  };
  function draw() {
    boost.hidden = !game.charges || !!game.failed;
    if (!boost.hidden) {
      const text =
        "+" +
        100 / Number(overdrive.divisor) +
        "%  " +
        "◆".repeat(game.charges) +
        "◇".repeat(overdrive.charges - game.charges);
      if (text !== boost.textContent) boost.textContent = text;
    }
    const active = chain.active(game.tick) && !game.failed;
    streak.hidden = !active;
    if (active) {
      const text = chain.total + " KO";
      if (streak.textContent !== text) streak.textContent = text;
      streak.style.setProperty(
        "--remaining",
        String(1 - (game.tick - chain.last) / HZ),
      );
    }
    if (game.failed || game.tick === 0) {
      chain.last = -Infinity;
      chain.total = 0;
      for (const a of layer.getAnimations({ subtree: true })) a.cancel();
    }
  }
  return { onEvent, draw };
}
