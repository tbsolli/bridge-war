import { Profile, items, type Item } from "./progression.ts";

const key = "bridge.profile.v1";
export function armory(onPurchase: () => void) {
  let persistent = true;
  let profile = new Profile();
  try {
    profile = Profile.read(localStorage.getItem(key));
  } catch {
    persistent = false;
  }
  const panel = document.getElementById("armory")!;
  const catalog = document.getElementById("catalog")!;
  const balance = document.getElementById("balance")!;
  const receipt = document.getElementById("receipt")!;
  const coins = document.getElementById("coins")!;
  let last = -1;
  function sync() {
    if (last === profile.coins) return;
    last = profile.coins;
    coins.textContent = String(last);
    coins.style.fontSize = Math.min(4, 19 / String(last).length) + "cqw";
    try {
      localStorage.setItem(key, JSON.stringify(profile));
    } catch {
      persistent = false;
    }
  }
  function render(note = "Applies on your next run") {
    sync();
    balance.textContent = profile.coins.toLocaleString("en-US") + " COINS";
    receipt.textContent = persistent
      ? note
      : "Storage unavailable · Session only";
    for (const id of Object.keys(items) as Item[]) {
      const item = items[id],
        cost = profile.cost(id);
      const upgrade = id === "speed" || id === "squad";
      const active = profile.equipped === id;
      const button = catalog.querySelector<HTMLButtonElement>("#buy-" + id)!;
      button.classList.toggle("active", active);
      button.disabled =
        cost !== undefined ? cost > profile.coins : upgrade || active;
      button.querySelector("b")!.textContent =
        item.name +
        (upgrade ? " · " + profile.levels[id] + "/" + item.prices.length : "");
      button.querySelector("small")!.textContent = item.detail;
      button.querySelector("span")!.textContent =
        cost !== undefined
          ? String(cost)
          : upgrade
            ? "MAX"
            : active
              ? "READY"
              : "EQUIP";
      button.classList.toggle("priced", cost !== undefined);
    }
  }
  for (const id of Object.keys(items) as Item[]) {
    const button = document.createElement("button");
    button.id = "buy-" + id;
    button.innerHTML = "<div><b></b><small></small></div><span></span>";
    button.onclick = () => {
      if (!profile.select(id)) return;
      last = -1;
      render(items[id].name + " · Next run");
      onPurchase();
    };
    catalog.append(button);
  }
  return { profile, sync, panel, render };
}
