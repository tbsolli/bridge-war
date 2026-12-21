import { combatFeedback } from "./feel.ts";
import { armory } from "./armory.ts";
import { setupUpdate } from "./update.ts";
import { feedback } from "./feedback.ts";
import { Game, Gate, clamp, HZ, WAVE } from "./game.ts";
import { view } from "./view.ts";

const el = (s: string) => document.querySelector<HTMLElement>(s)!;
const main = el("main"),
  pause = el("#pause"),
  overlay = el("#overlay");
const shop = armory(() => fx.play("claim", 0, 0, 1));
let shopping = false;
const game = new Game(shop.profile),
  scene = view(document.querySelector("canvas")!, game);
const fx = feedback(),
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
const options = el("#options"),
  message = el("#message"),
  record = el("#record");
const resetUpdate = setupUpdate(
  document.querySelector<HTMLButtonElement>("#update")!,
);
let best = 1;
try {
  best = Math.max(1, Number(localStorage.getItem("bridge.best")) || 1);
} catch {}
el("#resume").onclick = () => setPaused(false);
const labels = new Map<Gate, HTMLElement>();
const count = el("#count"),
  level = el("#level"),
  clock = el("#clock"),
  bar = el("#wave i");
const equipped = el("#equipped");
const preview = el("#next-lanes");
const boss = el("#boss"),
  notice = el("#notice"),
  hint = el("footer");
let pointer: number | undefined,
  lastX = 0,
  paused = false,
  last = performance.now(),
  debt = 0;
const deckWidth = (scene.project(1, 1).x - scene.project(0, 1).x) / 100;
function cancel() {
  pointer = undefined;
  game.target = game.x;
}
function setPaused(value: boolean) {
  cancel();
  paused = value;
  if (!value) {
    shopping = false;
    resetUpdate();
    fx.enable();
  }
  pause.classList.toggle("play", paused);
  pause.setAttribute("aria-label", paused ? "Resume" : "Pause");
  last = performance.now();
  hud();
}
el("#shop").onclick = el("#wallet").onclick = () => {
  resetUpdate();
  shopping = true;
  setPaused(true);
  shop.render();
};
el("#back").onclick = () => {
  shopping = false;
  hud();
};
pause.onclick = () => setPaused(!paused);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) setPaused(true);
});
main.onpointerdown = (e) => {
  if (
    paused ||
    game.failed ||
    pointer !== undefined ||
    (e.target as Element).closest("button")
  )
    return;
  fx.enable();
  main.setPointerCapture((pointer = e.pointerId));
  lastX = e.clientX;
  hint.style.opacity = "0";
};
main.onpointermove = (e) => {
  if (e.pointerId !== pointer) return;
  game.target = clamp(
    game.target + (e.clientX - lastX) / (main.clientWidth * deckWidth),
  );
  lastX = e.clientX;
};
main.onpointerup =
  main.onpointercancel =
  main.onlostpointercapture =
    (e) => {
      if (e.pointerId === pointer) pointer = undefined;
    };
const feel = combatFeedback(game, scene.project, reduced, fx.chord);
game.effect = (type, x, p, n, detail) => {
  feel.onEvent(type, x, p, n, detail);
  scene.effect(type, x, p, n);
  if (type === "fire" && game.special) fx.special(game.weapon === "rocket");
  else fx.play(type, x, p, n);
  if (!reduced.matches && (type === "loss" || (type === "hit" && n >= 20))) {
    main.animate(
      [
        { transform: "translate(0,0)" },
        { transform: "translate(-.65%,.35%)" },
        { transform: "translate(.48%,-.3%)" },
        { transform: "translate(-.24%,.12%)" },
        { transform: "none" },
      ],
      170,
    );
  }
  if (
    type === "fire" &&
    game.onGate &&
    game.gates[0]?.tier < 2 &&
    !reduced.matches
  ) {
    labels
      .get(game.gates[0])
      ?.querySelector("b")
      ?.animate(
        [
          { scale: "1.1", color: "#fffaaf" },
          { scale: "1", color: "white" },
        ],
        115,
      );
  }
  if (type === "pop") {
    const node = labels.get(game.gates[0]);
    node?.classList.remove("pop");
    if (node) {
      void node.offsetWidth;
      node.classList.add("pop");
    }
  }
  if (type === "loss")
    count.animate(
      [{ color: "#ff5555", transform: "scale(1.3)" }, { color: "white" }],
      300,
    );
};
function label(node: HTMLElement, value: string) {
  if (node.textContent !== value) node.textContent = value;
}
function hud() {
  shop.sync();
  equipped.hidden = game.weapon === "rifle" || game.tick >= 28 * HZ;
  if (!equipped.hidden)
    label(equipped, game.weapon.toUpperCase() + " · 1/" + game.interval);
  feel.draw();
  label(count, String(game.count));
  count.classList.toggle("boosted", game.temporary > 0n);
  count.style.fontSize = Math.min(6, 27 / count.textContent!.length) + "cqw";
  label(level, String(game.wave).padStart(2, "0"));
  label(
    clock,
    "0:" + String(Math.ceil((WAVE - game.tick) / HZ)).padStart(2, "0"),
  );
  bar.style.transform = "scaleX(" + (1 - game.tick / WAVE) + ")";
  for (const [g, node] of labels)
    if (!game.gates.includes(g)) {
      node.remove();
      labels.delete(g);
    }
  for (const g of game.gates) {
    let node = labels.get(g);
    if (!node) {
      node = document.createElement("div");
      node.className = g.weapon
        ? "gate weapon"
        : g.kind === 3
          ? "gate multiplier"
          : "gate";
      node.innerHTML = '<b></b><div class="track"><i></i></div>';
      el("#gates").append(node);
      labels.set(g, node);
    }
    const pt = scene.project(game.gateX, g.progress, 1.06);
    node.style.left = pt.x + "%";
    node.style.top = pt.y + "%";
    node.style.scale = String(0.91 + g.progress * 0.12);
    const text = g.kind === 2 && game.rate === 10 ? "MAX" : g.label;
    label(node.querySelector("b")!, text);
    node.style.fontSize = (g.weapon ? 4.15 : text.length > 4 ? 5.4 : 8) + "cqw";
    node.classList.toggle("full", g.tier === 2);
    node.querySelector("i")!.style.transform =
      "scaleX(" + Number((g.hits * 100n) / (2n * g.cost)) / 100 + ")";
  }
  const brute = game.enemies.find((e) => e.boss);
  const warning = game.tick >= 18 * HZ && game.tick <= 20 * HZ;
  boss.hidden = !brute && !warning;
  if (warning) {
    boss.style.left = game.enemyX < 0.5 ? "31%" : "69%";
    boss.style.top = "16%";
    label(boss.querySelector("b")!, String(game.rules.bossHP));
    boss.querySelector("i")!.style.transform = "scaleX(1)";
  }
  if (brute) {
    const pt = scene.project(brute.x, brute.progress, 5.5);
    if (pt.y < 14) pt.x = game.enemyX < 0.5 ? 68 : 32;
    boss.style.left = pt.x + "%";
    boss.style.top = Math.max(14, pt.y) + "%";
    label(boss.querySelector("b")!, String(brute.hp));
    boss.querySelector("i")!.style.transform =
      "scaleX(" + Number((brute.hp * 1000n) / brute.max) / 1000 + ")";
  }
  const next = game.enemyLane(game.wave + 1);
  preview.hidden = game.tick < 28 * HZ || next === game.enemyX;
  preview.classList.toggle("reverse", next > 0.5);
  notice.style.left =
    game.tick >= 28 * HZ ? "50%" : game.enemyX < 0.5 ? "70%" : "30%";
  label(
    notice,
    game.tick >= 28 * HZ
      ? game.kills +
          " KILLS  ·  " +
          game.losses +
          " LOST · +" +
          game.waveCoins +
          " COINS"
      : game.tick >= 18 * HZ && game.tick < 20 * HZ
        ? "BRUTE"
        : "",
  );
  overlay.hidden = !paused && !game.failed;
  if (game.wave > best) {
    best = game.wave;
    try {
      localStorage.setItem("bridge.best", String(best));
    } catch {}
  }
  options.hidden = !paused || shopping;
  shop.panel.hidden = !shopping;
  overlay.classList.toggle("shopping", shopping);
  if (paused) label(record, "BEST WAVE  " + best);
  label(message, shopping ? "ARMORY" : paused ? "PAUSED" : "SQUAD DOWN");
  if (game.failed) cancel();
  if (game.tick > 5 * HZ) hint.style.opacity = "0";
}
function frame(now: number) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!paused) {
    debt += dt * HZ;
    while (debt >= 1) {
      game.step();
      debt--;
    }
    hud();
    scene.draw(dt);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
