import type { Weapon } from "./progression.ts";
import type { Effect } from "./game.ts";

export function feedback() {
  let audio: AudioContext | undefined;
  let lastHit = -1;
  const preferences = { sound: true, vibration: true };
  type Setting = keyof typeof preferences;

  function enable() {
    if (!preferences.sound || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === "suspended") void audio.resume().catch(() => {});
    } catch {
      preferences.sound = false;
    }
  }
  for (const key of Object.keys(preferences) as Setting[]) {
    const button = document.getElementById(key)!;
    try {
      preferences[key] = localStorage.getItem("bridge." + key) !== "off";
    } catch {}
    function update() {
      button.setAttribute("aria-pressed", String(preferences[key]));
      button.textContent =
        key.toUpperCase() + "  " + (preferences[key] ? "ON" : "OFF");
    }
    update();
    button.onclick = () => {
      preferences[key] = !preferences[key];
      try {
        localStorage.setItem("bridge." + key, preferences[key] ? "on" : "off");
      } catch {}
      update();
      if (key === "sound") {
        enable();
        tone(520, 760, 0.1, 0.06);
      } else if (preferences.vibration) navigator.vibrate?.(20);
    };
  }
  function tone(
    start: number,
    end: number,
    length: number,
    volume: number,
    delay = 0,
    wave: OscillatorType = "sine",
    cutoff?: number,
  ) {
    if (!preferences.sound || audio?.state !== "running") return;
    const t = audio.currentTime + delay,
      o = audio.createOscillator(),
      g = audio.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(start, t);
    o.frequency.exponentialRampToValueAtTime(end, t + length);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    if (cutoff) {
      const filter = audio.createBiquadFilter();
      filter.frequency.value = cutoff;
      o.connect(filter).connect(g);
    } else o.connect(g);
    g.connect(audio.destination);
    o.start(t);
    o.stop(t + length);
  }
  const play: Effect = (type, _x, _p, n) => {
    if (type === "shard" || type === "pickup") tone(987, 1318, 0.09, 0.027);
    if (type === "shield") tone(140, 880, 0.3, 0.075, 0, "triangle");
    if (type === "finish")
      [392, 494, 587, 784, 988].forEach((f, i) =>
        tone(f, f, 0.32, 0.05, i * 0.075),
      );

    const heavy = type === "hit" && n >= 20;
    if (type === "fire") tone(315, 48, 0.086, 0.069, 0, "triangle");
    if (
      type === "hit" &&
      (heavy || (audio && audio.currentTime - lastHit > 0.065))
    ) {
      lastHit = audio?.currentTime ?? -1;
      tone(
        heavy ? 145 : 235,
        36,
        heavy ? 0.48 : 0.115,
        heavy ? 0.24 : 0.055,
        0,
        "triangle",
      );
    }
    if (heavy)
      [392, 494, 587, 784].forEach((freq, i) =>
        tone(freq, freq, 0.34, 0.075, 0.12 + i * 0.075),
      );
    if (type === "crit") {
      tone(150, 34, 0.18, 0.113);
      tone(1320, 880, 0.085, 0.044);
      if (preferences.vibration) navigator.vibrate?.(14);
    }
    if (type === "blast") tone(136, 33, 0.22, 0.084, 0, "triangle");
    if (type === "cascade") {
      tone(205, 43, 0.31, 0.13, 0.075, "triangle");
      tone(659, 988, 0.18, 0.047, 0.14);
      if (preferences.vibration) navigator.vibrate?.(18);
    }
    if (type === "loss") tone(175, 42, 0.22, 0.13);
    if (type === "pop") tone(550, 920, 0.11, 0.055);
    if (type === "claim")
      [523, 659, 784].forEach((f, i) => tone(f, f, 0.19, 0.066, i * 0.065));
    if (preferences.vibration && (heavy || type === "claim" || type === "loss"))
      navigator.vibrate?.(heavy ? 40 : type === "loss" ? 23 : 12);
  };
  function special(weapon: Weapon, spin: number) {
    if (weapon === "minigun") {
      tone(185 + spin * 26, 40, 0.061, 0.067, 0, "triangle");
      tone(86, 36, 0.082, 0.078);
    } else if (weapon === "laser") {
      tone(1600, 180, 0.21, 0.057, 0, "triangle");
      tone(460, 220, 0.13, 0.068);
    } else if (weapon === "tesla") {
      [0, 0.035, 0.07].forEach((d, i) =>
        tone(580 + i * 260, 100, 0.065, 0.027, d, "sawtooth"),
      );
    } else if (weapon === "rocket") tone(152, 31, 0.36, 0.18, 0, "triangle");
    else tone(1100, 260, 0.135, 0.054);
  }
  function chord(k: number) {
    const notes = [392, 494, 587, 659, 784, 988];
    const f = notes[Math.min(notes.length - 1, Math.floor(k / 10))];
    tone(f, f, 0.15, 0.04);
    tone(f * 1.5, f * 1.5, 0.12, 0.023, 0.04);
  }
  let beat = 0,
    index = 0;
  const bass = [98, 147, 196, 147, 110, 165, 220, 147];
  function music(tension: number, dt: number) {
    if (!preferences.sound || audio?.state !== "running") return;
    beat += (dt * (88 + 34 * tension)) / 60;
    if (beat < 1) return;
    beat -= 1;
    const note = bass[index++ % bass.length];
    tone(note, note, 0.34, 0.029, 0, "triangle", 260 + 1100 * tension);
  }
  return { enable, play, special, chord, music };
}
