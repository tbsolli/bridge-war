import {
  district,
  goals,
  loadout,
  mods,
  readSave,
  writeSave,
} from "./cyber.ts";
import { combatFeedback } from "./feel.ts";
import { armory } from "./armory.ts";
import { setupUpdate } from "./update.ts";
import { feedback } from "./feedback.ts";
import { Game, Gate, clamp, HZ } from "./game.ts";
import { bossAt } from "./StageCrescendoDirector.ts";
import { view } from "./view.ts";

const el = (s: string) => document.querySelector<HTMLElement>(s)!;
const main = el("main"),
  pause = el("#pause"),
  overlay = el("#overlay");
const shop = armory(() => fx.play("claim", 0, 0, 1));
let shopping = false;
const saveKey = "bridge.skyway.v1";
let saved = null;
try {
  saved = localStorage.getItem(saveKey);
} catch {}
const game = new Game(shop.profile, false, readSave(saved)),
  scene = view(document.querySelector("canvas")!, game);
const fx = feedback(),
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
const options = el("#options"),
  message = el("#message"),
  record = el("#record");
const resetUpdate = setupUpdate(
  document.querySelector<HTMLButtonElement>("#update")!,
);
const power = el("#overclock"),
  firewall = el("#firewall"),
  kit = el("#kit"),
  districtName = el("#district"),
  data = el("#data");
let lastSave = game.journal.save;
power.onclick = () => {
  if (!paused) {
    fx.enable();
    game.overclock();
  }
};
kit.onclick = () => {
  const save = game.journal.save;
  const equipped =
    save.unlocked[
      (save.unlocked.indexOf(save.equipped!) + 1) % save.unlocked.length
    ];
  game.journal = { ...game.journal, save: { ...save, equipped } };
  hud();
};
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

const boss = el("#boss"),
  notice = el("#notice"),
  hint = el("footer");
let pointer: number | undefined,
  lastX = 0,
  startY = 0,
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
  startY = e.clientY;
  lastX = e.clientX;
  hint.style.opacity = "0";
};
main.onpointermove = (e) => {
  if (e.pointerId !== pointer) return;
  if (startY - e.clientY > main.clientWidth * 0.09) {
    game.jump();
    startY = -Infinity;
  }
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
const debug = el("#debug"),
  toggle = el("#debug-toggle");
function toggleDebug() {
  debug.hidden = !debug.hidden;
  toggle.setAttribute("aria-pressed", String(!debug.hidden));
  toggle.textContent = debug.hidden ? "DEBUG OFF" : "DEBUG ON";
}
toggle.onclick = toggleDebug;
document.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.code === "KeyE" && !paused) game.overclock();
  if (e.code === "KeyD") toggleDebug();
  if (e.code === "Space" && !paused) {
    e.preventDefault();
    fx.enable();
    game.jump();
  }
});
const feel = combatFeedback(game, scene.project, reduced, fx.chord);
game.effect = (type, x, p, n, detail) => {
  if (type === "graze" || type === "shatter" || type === "unlock") {
    const tag = el("#graze");
    tag.textContent =
      type === "graze"
        ? "SLIPSTREAM GRAZE ×" + n
        : type === "shatter"
          ? "SHATTER  ◆ +SHARDS"
          : "UNLOCK · " + loadout(game.journal.save)?.trail;
    tag.animate(
      [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }],
      900,
    );
  }
  if (type === "finish") {
    const pulse = el("#pulse");
    pulse.textContent = "SECTOR " + n + " · " + detail;
    pulse.animate(
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.18 },
        { opacity: 1, offset: 0.66 },
        { opacity: 0 },
      ],
      1100,
    );
    if (!reduced.matches)
      main.animate(
        [
          { boxShadow: "inset 0 0 0 #ffd14700" },
          { boxShadow: "inset 0 0 14cqw #ffd147" },
          { boxShadow: "inset 0 0 0 #ffd14700" },
        ],
        740,
      );
  }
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
  const aimed = type === "fire" || type === "pop" ? game.aimGate : undefined;
  if (type === "fire" && aimed && aimed.tier < 2 && !reduced.matches) {
    labels
      .get(aimed)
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
    const node = aimed && labels.get(aimed);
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
  const stage = game.stage,
    save = game.journal.save;
  if (lastSave !== save) {
    lastSave = save;
    try {
      localStorage.setItem(saveKey, writeSave(save));
    } catch {}
  }
  const cosmetic = loadout(save);
  const zone = district(game.wave);
  label(
    districtName,
    zone.name.toUpperCase() + (cosmetic ? "  //  " + cosmetic.badge : ""),
  );
  main.style.setProperty(
    "--sector",
    "#" + zone.light.toString(16).padStart(6, "0"),
  );
  label(data, "◆ " + save.shards + (game.combo ? "  ×" + game.combo : ""));
  power.hidden = stage.phase === "breather";
  const ready = stage.phase === "peak" && game.charge >= 100;
  label(
    power,
    game.shield
      ? "PHASE SHIELD"
      : ready
        ? "⚡ OVERCLOCK"
        : game.charge >= 100
          ? "READY AT 65%"
          : "OC  " + Math.floor(game.charge) + "%",
  );
  power.classList.toggle("ready", ready || !!game.shield);
  power.style.setProperty(
    "--fill",
    (game.shield ? game.shield / 180 : game.charge / 100) * 100 + "%",
  );
  firewall.hidden = stage.phase !== "breather";
  if (!firewall.hidden)
    firewall.querySelectorAll("span").forEach((node, i) => {
      const id = game.choices[i];
      label(
        node,
        mods[id].name + " +" + (game.stacks[id] + 1) + "\n" + mods[id].detail,
      );
      node.classList.toggle("chosen", (game.x < 0.5 ? 0 : 1) === i);
    });
  if (paused) {
    label(
      el("#goals"),
      "SECTOR CONTRACTS\n" +
        goals(game.wave)
          .map(
            (c, i) => c.label + "  " + game.journal.progress[i] + "/" + c.goal,
          )
          .join("\n") +
        "\n" +
        mods
          .map((m, i) => (game.stacks[i] ? m.name + " ×" + game.stacks[i] : ""))
          .filter(Boolean)
          .join(" · "),
    );
    kit.hidden = !cosmetic;
    if (cosmetic) label(kit, cosmetic.badge + " / " + cosmetic.trail + "  ›");
  }
  if (!debug.hidden)
    label(
      debug,
      `stageIndex ${stage.stageIndex} · ${stage.phase}
stageProgress ${stage.stageProgress.toFixed(3)}
tension ${stage.tension.toFixed(3)}
modifiers ${[...stage.activeModifiers, ...mods.map((m, i) => (game.stacks[i] ? m.name + " ×" + game.stacks[i] : "")).filter(Boolean)].join(", ") || "none"}`,
    );
  equipped.hidden = game.weapon === "rifle" || stage.phase === "breather";
  if (!equipped.hidden)
    label(equipped, game.weapon.toUpperCase() + " · 1/" + game.interval);
  feel.draw();
  label(count, String(game.count));
  count.classList.toggle("boosted", game.temporary > 0n);
  count.style.fontSize = Math.min(6, 27 / count.textContent!.length) + "cqw";
  label(level, String(game.wave).padStart(2, "0"));
  label(clock, Math.floor(stage.stageProgress * 100) + "%");
  bar.style.transform = "scaleX(" + stage.stageProgress + ")";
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
    const pt = scene.project(g.x, g.progress, 1.06);
    node.style.left = pt.x + "%";
    const blocked = game.obstacles.some(
      (r) =>
        Math.abs(r.x - g.x) < 0.3 &&
        Math.abs((1 - g.progress) * 19 - (r.at - game.distance)) < 2.5,
    );
    node.style.top = pt.y - (blocked ? 10 : 0) + "%";
    node.style.scale = String(0.91 + g.progress * 0.12);
    const text = g.kind === 2 && game.rate === 10 ? "MAX" : g.label;
    label(node.querySelector("b")!, text);
    node.style.fontSize = (g.weapon ? 4.15 : text.length > 4 ? 5.4 : 8) + "cqw";
    node.classList.toggle("full", g.tier === 2);
    node.querySelector("i")!.style.transform =
      "scaleX(" + Number((g.hits * 100n) / (2n * g.cost)) / 100 + ")";
  }
  const brute = game.enemies.find((e) => e.boss);
  const warning = game.distance >= bossAt - 6 && game.distance <= bossAt;
  boss.hidden = !brute && !warning;
  districtName.hidden = !boss.hidden || stage.phase === "breather";
  if (warning) {
    boss.style.left = game.enemyX < 0.5 ? "31%" : "69%";
    boss.style.top = "16%";
    label(boss.querySelector("b")!, String(game.rules.bossHP));
    boss.querySelector("i")!.style.transform = "scaleX(1)";
  }
  if (brute) {
    const pt = scene.project(brute.x, brute.progress, 5.5);
    if (pt.y < 14) pt.x = brute.x < 0.5 ? 68 : 32;
    boss.style.left = pt.x + "%";
    boss.style.top = Math.max(14, pt.y) + "%";
    label(boss.querySelector("b")!, String(brute.hp));
    boss.querySelector("i")!.style.transform =
      "scaleX(" + Number((brute.hp * 1000n) / brute.max) / 1000 + ")";
  }
  notice.style.left =
    stage.phase === "breather" ? "50%" : game.enemyX < 0.5 ? "70%" : "30%";
  label(
    notice,
    stage.phase === "breather"
      ? game.kills +
          " KILLS  ·  " +
          game.losses +
          " LOST · +" +
          game.waveCoins +
          " COINS"
      : warning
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
  if (paused) label(record, "BEST SECTOR  " + best);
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
    fx.music(game.tension, dt);
    scene.draw(dt);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
