import {
  facilities,
  medals,
  techs,
  description,
  tuning,
  type Profile,
  type Tech,
} from "./progression.ts";

// The skyline is fixed. Each new floor changes the silhouette of its tower.
function skyline(p: Profile) {
  const range = (n: number, fn: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => fn(i)).join("");
  const city = range(25, (i) => {
    const h = 13 + ((i * 53) % 47);
    return `<g transform="translate(${i * 15} ${94 - h})"><rect width="13" height="${h}" fill="#0b1431"/><path stroke="#4160a3" stroke-dasharray="1 4" d="M3 3v${h}m5 -${h}v${h}"/></g>`;
  });
  const towers = techs
    .map((id, i) => {
      const f = facilities[id],
        rank = p.buildings[id],
        accent = rank ? f.color : "#6987aa";
      const top = rank ? -(22 + rank * 9) : 0;
      const roof = [
        '<path d="M-16 0v-23h6v18h6v-26h6v24h6v-10h6v17" fill="#11223e" stroke="currentColor"/><path stroke="#fff" d="M-16 -20h6m6 -8h6m6 14h6"/>',
        '<path d="M0 -32L14 -12 0 4 -14 -12Z" fill="#122c4c" stroke="currentColor" stroke-width="2"/><path d="M0 -29L4 -12 0 0Z" fill="white"/><ellipse cy="-10" rx="21" ry="4" stroke="currentColor" fill="none"/>',
        '<path d="M0 2v-36" stroke="currentColor" stroke-width="3"/><circle cy="-33" r="3" fill="white"/>' +
          range(
            4,
            (k) =>
              `<ellipse cy="${-3 - k * 6}" rx="${16 - k * 2}" ry="3" stroke="currentColor" fill="#29305b"/>`,
          ),
      ][i];
      return `<g transform="translate(${70 + i * 110},${i === 1 ? 93 : 107})" style="color:${accent}">
 <ellipse rx="44" ry="13" fill="#080f23" stroke="currentColor" stroke-dasharray="${rank ? "none" : "4 3"}"/>
 <ellipse rx="36" ry="9" stroke="currentColor" fill="#172849"/>
 ${
   rank
     ? `<path d="M-23 ${top}h46V1L0 8 -23 1Z" fill="#14213e" stroke="currentColor"/>
 <path d="M0 ${top}h23V1L0 8Z" fill="#080f20"/>
 ${range(rank + 1, (k) => `<path d="M-19 ${-4 - 9 * k}l18 5 19 -5" stroke="currentColor" fill="none" stroke-width="3"/>`)}
 <g transform="translate(0 ${top})"><path d="M-24 0L0 -8 24 0 0 7Z" fill="#364875" stroke="currentColor"/>${roof}</g>`
     : '<path stroke="currentColor" stroke-dasharray="3 3" d="M-23 0V-29l23 -7 23 7V0M0 5v-28l-23 -6m23 6 23 -6" fill="#192e4c66"/><path stroke="white" stroke-width="2" d="M-5 -12H5M0 -17v10"/>'
 }
 <text y="26" font-size="10" font-weight="bold" letter-spacing="1" fill="currentColor" text-anchor="middle">${f.name.toUpperCase()}</text></g>`;
    })
    .join("");
  return `<svg viewBox="0 -18 360 160" aria-hidden="true"><defs><linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#0c1739"/><stop offset=".6" stop-color="#624197"/><stop offset="1" stop-color="#10182d"/></linearGradient></defs>
 <rect y="-18" width="360" height="160" fill="url(#dusk)"/>
 <circle cx="265" cy="25" r="28" fill="#ff8f94"/>
 <path stroke="#513f85" stroke-width="3" d="M235 25h60m-60 7h60m-60 8h60m-60 7h60"/>
 ${city}<path fill="#0c162e" d="M0 87L180 64 360 87V142H0Z"/>
 <path d="M0 107L180 83 360 107M0 117L180 93 360 117" fill="none" stroke="#267695"/>${towers}</svg>`;
}
export function setupBase(
  panel: HTMLElement,
  p: Profile,
  earned: () => number,
  save: () => void,
  restart: () => void,
  close: () => void,
) {
  let trophies = false;
  function render(note = "") {
    const available = p.available(earned());
    const ready = medals.filter((_, i) => p.ready(i)).length;
    const buildings = techs
      .map((id) => {
        const f = facilities[id],
          level = p.buildings[id],
          cost = f.prices[level],
          locked = p.builds < f.requires,
          active = p.equipped === id;
        const rank = Math.min(5, level + 1);
        return `<article style="--ink:${f.color}">
 <div><b>${f.gun}</b> <small>${level}/5</small>
 <p>${level && cost !== undefined ? "Next · " : ""}${description(id, rank)} · Crit 1/${tuning(rank).critEvery}</p>
 <div class="xp"><i style="width:${(cost === undefined ? 1 : Math.min(1, available / cost)) * 100}%"></i></div></div>
 ${level ? `<button data-equip="${id}" ${active ? "disabled" : ""}>${active ? "READY" : "EQUIP"}</button>` : ""}
 <button data-build="${id}" ${locked || cost === undefined || cost > available ? "disabled" : ""}>${locked ? "HQ LV " + f.requires : cost === undefined ? "MAX" : (level ? "UPGRADE" : "BUILD") + "<br>◆ " + cost}</button></article>`;
      })
      .join("");
    const awards = medals
      .map(([name, key, goal, coins], i) => {
        const amount = p.progress(i);
        const label = {
          kills: "kills",
          gates: "gates claimed",
          chains: "chain reactions",
          bosses: "bosses down",
          sectors: "sectors cleared",
          builds: "base upgrades",
        }[key];
        return `<article><div><b>${name}</b><p>${amount} / ${goal} ${label}</p><div class="xp"><i style="width:${(amount / goal) * 100}%"></i></div></div>
 <button data-award="${i}" ${p.ready(i) ? "" : "disabled"}>${p.claimed.includes(i) ? "CLAIMED" : (p.ready(i) ? "CLAIM" : "REWARD") + "<br>" + coins + " G"}</button></article>`;
      })
      .join("");
    panel.innerHTML = `<div class="hqhead"><div>SKYLINE HQ <small>LV ${p.builds}</small></div><b>◆ ${available}</b></div>
 <nav><button data-tab="base" aria-pressed="${!trophies}">BASE</button><button data-tab="awards" aria-pressed="${trophies}">ACHIEVEMENTS ${ready ? "· " + ready : ""}</button></nav>
 ${trophies ? "" : skyline(p)}
 <div class="hqrows">${trophies ? awards : buildings}</div>
 <div class="hqnote" role="status">${note || (trophies ? "Earn gold for the armory · " + p.coins + " G" : "Collect ◆ on the road · Build to raise HQ level")}</div>
 <div class="hqactions"><button data-close>BACK</button><button data-start>NEW RUN · ${p.equipped.toUpperCase()}</button></div>`;
  }
  panel.onclick = (e) => {
    const b = (e.target as Element).closest("button");
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.close !== undefined) return close();
    if (d.start !== undefined) return restart();
    if (d.tab) {
      trophies = d.tab === "awards";
      render();
      return;
    }
    let message = "";
    const id = (d.build || d.equip) as Tech;
    if (d.award !== undefined) {
      const n = Number(d.award);
      if (!p.claim(n)) return;
      message = medals[n][0] + " · +" + medals[n][3] + " gold";
    } else {
      if (!(d.build ? p.build(id, earned()) : p.equip(id))) return;
      message = facilities[id].gun + " LV " + p.buildings[id] + " · Next run";
    }
    const scroll = panel.querySelector(".hqrows")!.scrollTop;
    save();
    render(message);
    panel.querySelector(".hqrows")!.scrollTop = scroll;
  };
  return () => {
    trophies = false;
    render();
  };
}
