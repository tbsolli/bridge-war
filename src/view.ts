import { district, loadout } from "./cyber.ts";
import { LENGTH } from "./StageCrescendoDirector.ts";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Game, visible } from "./game.ts";

const box = new T.BoxGeometry(),
  ball = new T.SphereGeometry(0.5, 8, 5);
const X = (x: number) => 10 * x - 5,
  Z = (p: number) => 19 * p - 12;
function model(
  blue: boolean,
  boss = false,
  explosive = false,
  weapon = "rifle",
  rank = 0,
  armored = false,
) {
  const parts: T.BufferGeometry[] = [];
  function part(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    geo: T.BufferGeometry = box,
  ) {
    const piece = geo.clone().scale(w, h, d).translate(x, y, z);
    const colors = new Float32Array(piece.attributes.position.count * 3);
    const c = new T.Color(color);
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
    piece.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(piece);
  }
  const armor = explosive ? 0xff8200 : blue ? 0x067aff : 0xff273c,
    dark = blue ? 0x082768 : 0x960d27;
  for (const s of [-1, 1]) {
    part(dark, s * 0.318, 0.56, 0, 0.072, 0.135, 0.27);
    if (boss) {
      part(0x412239, s * 0.413, 0.62, 0, 0.39, 0.4, 0.56);
      part(0xffae22, s * 0.413, 0.824, 0, 0.09, 0.04, 0.55);
      part(0xbb1930, s * 0.455, 0.39, 0.21, 0.33, 0.34, 0.42);
      part(0xffd465, s * 0.275, 1.15, 0, 0.1, 0.31, 0.13);
    }
    part(armor, s * 0.29, 0.5, 0, 0.23, 0.34, 0.36, ball);
    part(dark, s * 0.29, 0.39, 0.04, 0.18, 0.22, 0.23);
  }
  part(armor, 0, 0.51, 0, 0.52, 0.52, 0.41);
  part(dark, 0, 0.78, 0, 0.58, 0.4, 0.55, ball);
  part(armor, 0, 0.94, 0, 0.73, 0.61, 0.71, ball);
  part(armor, 0, 0.91, 0.025, 0.73, 0.08, 0.69, ball);
  // Dark visor wrap and luminous slit read from the overhead camera.
  part(0x101328, 0, 1.06, 0, 0.69, 0.17, 0.49);
  part(
    blue ? 0x51fdff : 0xffce75,
    0,
    1.153,
    blue ? -0.12 : 0.12,
    0.51,
    0.035,
    0.1,
  );
  if (blue) {
    part(0x174798, 0, 0.53, 0.23, 0.38, 0.37, 0.2);
    part(0x66dfff, 0, 0.61, 0.34, 0.29, 0.065, 0.03);
    if (weapon === "minigun" || weapon === "laser" || weapon === "tesla") {
      const lit =
        weapon === "minigun"
          ? 0xff9137
          : weapon === "laser"
            ? 0x44fcff
            : 0xce79ff;
      const length = 0.8 + 0.07 * rank;
      part(0x131935, 0.29, 0.66, -0.33, 0.31, 0.34, length);
      for (const sign of [-1, 1]) {
        if (weapon === "minigun")
          part(0x778393, 0.29 + sign * 0.09, 0.74, -0.67, 0.105, 0.12, length);
        else if (weapon === "laser")
          part(lit, 0.29 + sign * 0.12, 0.83, -0.55, 0.055, 0.06, length);
        else part(lit, 0.29 + sign * 0.14, 0.79, -0.85, 0.12, 0.24, 0.48, ball);
      }
      for (let k = 0; k < rank; k++)
        part(lit, 0.29, 0.86, -0.19 - k * 0.14, 0.21, 0.06, 0.07);
      part(lit, 0.29, 0.71, -0.68 - length * 0.48, 0.22, 0.14, 0.11);
      if (rank >= 4) part(lit, -0.31, 0.68, 0.04, 0.18, 0.3, 0.42);
    } else if (weapon === "rocket") {
      part(0x263049, 0.31, 0.75, -0.3, 0.28, 0.28, 1.2);
      part(0xff6528, 0.31, 0.76, -0.78, 0.3, 0.3, 0.21);
      part(0xffdf75, 0.31, 0.76, 0.17, 0.3, 0.3, 0.1);
    } else if (weapon === "pulse") {
      part(0x153273, 0.28, 0.65, -0.51, 0.24, 0.22, 0.94);
      for (const side of [-1, 1])
        part(0x66ffff, 0.28 + side * 0.08, 0.77, -0.62, 0.07, 0.055, 0.75);
    } else {
      part(0x142038, 0.27, 0.61, -0.47, 0.15, 0.16, 0.79);
      part(0xffcf45, 0.27, 0.61, -0.84, 0.18, 0.18, 0.12);
    }
    part(0x80efff, 0, 1.224, 0, 0.105, 0.035, 0.26);
  } else {
    part(0x48102b, 0, 0.82, 0.261, 0.52, 0.21, 0.1);
    for (const s of [-1, 1])
      part(0xffdc58, s * 0.124, 0.83, 0.32, 0.14, 0.06, 0.03);
  }
  if (!blue) {
    part(boss ? 0xffc552 : 0xa31127, 0, 1.21, 0, 0.085, 0.04, 0.31);
    part(0x391d35, 0, 0.49, 0.217, 0.33, 0.14, 0.04);
  }
  if (armored) {
    for (const side of [-1, 1]) {
      part(0x141c38, side * 0.36, 0.71, 0, 0.29, 0.5, 0.61);
      part(0xee2647, side * 0.36, 0.95, 0, 0.26, 0.12, 0.58);
    }
    part(0x202943, 0, 1.16, 0, 0.65, 0.19, 0.63);
    part(0xe6fbff, 0, 1.27, 0, 0.15, 0.05, 0.6);
    part(0x101426, 0, 0.59, 0.33, 0.82, 0.65, 0.16);
    part(0xff2851, 0, 0.84, 0.42, 0.75, 0.11, 0.05);
    part(0xe6fbff, 0, 0.64, 0.42, 0.38, 0.07, 0.05);
  }
  if (explosive) {
    for (const sign of [-1, 1]) {
      part(0x242038, sign * 0.33, 0.71, -0.13, 0.21, 0.73, 0.32);
      part(0xffd038, sign * 0.33, 0.81, -0.13, 0.225, 0.2, 0.34);
    }
    part(0x25223a, 0, 1.204, 0, 0.47, 0.09, 0.42);
    part(0xffff97, 0, 1.26, -0.062, 0.085, 0.04, 0.18);
    part(0xffff97, 0, 1.26, 0.115, 0.085, 0.04, 0.068);
  }
  return mergeGeometries(parts);
}
export function view(canvas: HTMLCanvasElement, game: Game) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32, 9 / 16, 0.5, 90);
  camera.position.set(0, 24, 18);
  camera.position.multiplyScalar(4 / 3);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const vector = new T.Vector3();
  function project(x: number, p: number, h = 0) {
    vector.set(X(x), h, Z(p)).project(camera);
    return { x: 50 + 50 * vector.x, y: 50 - 50 * vector.y };
  }
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  scene.add(new T.HemisphereLight(0xfffaff, 0xc1d6ff, 1.88));
  const sun = new T.DirectionalLight(0xfff4d2, 2.05);
  sun.position.set(-5, 10, 4);
  scene.add(sun);
  const matrix = new T.Matrix4(),
    color = new T.Color();
  function pool(geo: T.BufferGeometry, n: number, material: T.Material) {
    const mesh = new T.InstancedMesh(geo, material, n);
    mesh.count = 0;
    mesh.frustumCulled = false;
    scene.add(mesh);
    function add(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      tint?: number,
    ) {
      const j = mesh.count++;
      mesh.setMatrixAt(j, matrix.makeScale(w, h, d).setPosition(x, y, z));
      if (tint !== undefined) mesh.setColorAt(j, color.setHex(tint));
    }
    function upload() {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    return { mesh, add, upload };
  }
  const solid = new T.MeshLambertMaterial(),
    flat = new T.MeshBasicMaterial();
  const road = pool(box, 800, solid),
    block = road.add;
  block(0, -0.42, 0, 10, 0.8, 46, 0x26304a);
  for (let j = -10; j <= 10; j++) {
    block(0, 0.001, j * 2, 9.8, 0.012, 0.025, 0x495470);
    block(0, 0.01, j * 2, 0.105, 0.02, 1.05, 0x8293bb);
    for (const s of [-1, 1]) {
      block(4.96 * s, 0.14, j * 2, 0.32, 0.44, 2, 0x475974);
      block(4.96 * s, 0.39, j * 2, 0.32, 0.11, 2, 0x54618e);
      block(4.96 * s, 0.42, j * 2, 0.34, 0.12, 0.62, 0x334960);
      block(4.96 * s, 0.49, j * 2, 0.33, 0.04, 0.39, 0x20d4df);
      if (j % 3 === 0) {
        block(s * 5, 0.46, j * 2, 0.5, 0.95, 0.54, 0x425575);
        block(s * 5, 0.98, j * 2, 0.4, 0.16, 0.43, 0x95fbff);
      }
    }
  }
  for (const s of [-1, 1]) {
    block(s * 4.53, 0, 0, 0.104, 0.018, 44, 0x22b6d9);
    block(s * 4.74, 0, 0, 0.26, 0.014, 44, 0x79899d);
    for (let i = 0; i < 2; i++)
      block(s * (1.22 + i * 2.2), -0.004, 0, 0.52, 0.012, 44, 0x303a57);
    block(s * 5.3, -1.6, 0, 0.8, 0.1, 46, 0x172850);
  }
  // Paired chevrons and patched expansion joints.
  for (const side of [-1, 1]) {
    for (const z of [-9, -1, 5]) {
      for (const dir of [-1, 1])
        for (let i = 0; i < 6; i++)
          block(
            side * 2.45 + dir * i * 0.096,
            0.016,
            z + i * 0.08,
            0.16,
            0.01,
            0.18,
            0x525a76,
          );
    }
    for (let j = 0; j < 7; j++) {
      const z = j * 4 - 14;
      block(4.18 * side, 0.02, z, 0.36, 0.03, 0.6, 0x667587);
      for (let i = 0; i < 4; i++)
        block(
          4.18 * side,
          0.04,
          z - 0.2 + i * 0.13,
          0.26,
          0.01,
          0.066,
          0x344459,
        );
      for (let i = 0; i < 5; i++)
        block(
          side * (3.96 - i * 0.106),
          0.012,
          z + 0.23 + Math.sin(i * 2 + j) * 0.09,
          0.14,
          0.014,
          0.06,
          0x87929f,
        );
    }
  }
  road.upload();
  const city = new T.Mesh(
    new T.PlaneGeometry(80, 100),
    new T.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        heat: { value: 0 },
        sky: { value: new T.Color() },
        accent: { value: new T.Color() },
      },
      vertexShader:
        "varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 v;uniform float time,heat;uniform vec3 sky,accent;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.5,97.3)))*1437.14);}
    void main(){
      vec2 uv=vec2(abs(v.x)-4.5,v.y+time*.64);
      vec2 cell=floor(uv/vec2(1.8,3.4));
      float n=hash(cell);
      vec2 q=fract(uv/vec2(1.8,3.4));
      vec3 c=mix(sky,vec3(.12,.025,.15),.42*heat);
      if(q.x>.09&&q.y>.045){
        c*=.32+.36*n;
        vec2 pane=fract(q*vec2(6.,14.));
        if(pane.x<.51&&pane.y<.51&&hash(floor(uv*vec2(3.,4.)))>.61)c+=accent*(.18+.24*n);
        if(q.x<.12||q.y<.065)c+=accent*.36;
        if(q.y>.68&&q.y<.85&&q.x>.24&&q.x<.74)c*=.24;
      }
      float streak=fract(v.y*.08+time*.35+hash(vec2(floor(v.x*12.),0.)));
      if(streak>.94&&fract(v.x*12.)<.07)c+=accent*.24;
      gl_FragColor=vec4(c,1.);
    }`,
    }),
  );
  city.rotation.x = -Math.PI / 2;
  city.position.y = -1.7;
  scene.add(city);
  const paint = new T.MeshLambertMaterial({ vertexColors: true });
  const kits = {
    rifle: model(true),
    pulse: model(true, false, false, "pulse"),
    rocket: model(true, false, false, "rocket"),
  };
  let custom: { id: string; geometry: T.BufferGeometry } | undefined;
  const blues = pool(kits.rifle, 40, paint),
    reds = pool(model(false), 512, paint),
    brute = pool(model(false, true), 1, paint),
    boots = pool(box, 1120, solid),
    flashes = pool(new T.OctahedronGeometry(0.5), 80, flat);
  const shadows = pool(
    new T.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2),
    560,
    new T.MeshBasicMaterial({
      color: 0x192542,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );
  const shots = pool(box, 1080, flat),
    trim = pool(box, 360, flat);
  const lane = new T.Mesh(
    new T.PlaneGeometry(4.55, 28),
    new T.MeshBasicMaterial({
      color: 0x00bdff,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
    }),
  );
  lane.rotation.x = -Math.PI / 2;
  scene.add(lane);
  const ring = new T.Mesh(
    new T.RingGeometry(0.91, 1, 48),
    new T.MeshBasicMaterial({ color: 0xffdb35, transparent: true }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  scene.add(ring);
  const guards = pool(model(false, false, false, "rifle", 0, true), 64, paint);
  const tanks = pool(model(false, false, true), 32, paint);
  const waves = pool(
    new T.RingGeometry(0.9, 1, 28).rotateX(-Math.PI / 2),
    16,
    flat,
  );
  const flames = pool(new T.IcosahedronGeometry(0.5), 16 * 9, solid);
  const bolts = pool(box, 224, flat);
  const dynamic = [
    blues,
    reds,
    brute,
    boots,
    flashes,
    shadows,
    shots,
    trim,
    tanks,
    guards,
    waves,
    flames,
    bolts,
  ];
  const bursts: { start: number; x: number; z: number; radius: number }[] = [];
  const arcs: {
    start: number;
    x: number;
    to: number;
    fromZ: number;
    z: number;
    type: string;
  }[] = [];
  let slow = 0;
  let sequence = 0;
  const shock = new T.Mesh(
    new T.RingGeometry(0.93, 1, 48),
    new T.MeshBasicMaterial({
      color: 0xffae35,
      transparent: true,
      depthWrite: false,
    }),
  );
  shock.rotation.x = -Math.PI / 2;
  scene.add(shock);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let detonation = -10;
  let fired = -10,
    wounded = -10;
  let burst = -10,
    time = 0;
  const streaks: {
    targets: number[];
    boosted: boolean;
    special: boolean;
    rocket: boolean;
    start: number;
    x: number;
    end: number;
    n: number;
  }[] = [];
  const sparks: {
    start: number;
    x: number;
    z: number;
    angle: number;
    gold: boolean;
  }[] = [];

  function effect(type: string, x: number, p: number, n: number) {
    if (type === "blast" && bursts.length < 16) {
      bursts.push({
        start: time + Math.min(0.18, sequence++ * 0.08),
        x: X(x),
        z: Z(p),
        radius: n,
      });
    }
    if (type === "arc" || type === "link" || type === "beam") {
      const prev = n > 1 ? arcs.at(-1) : undefined;
      if (!prev) arcs.length = 0;
      arcs.push({
        start: time,
        x: prev?.to ?? X(game.x),
        fromZ: prev?.z ?? 6.7,
        to: X(x),
        z: Z(p),
        type,
      });
    }
    if (type === "fire") {
      sequence = 0;
      fired = time;
      streaks.push({
        targets: game.aimGate ? [X(game.aimGate.x)] : [],
        boosted: game.charges > 0 && !game.onGate && !!game.frontEnemy,
        special: game.special,
        rocket: game.weapon === "rocket",
        start: time,
        x,
        end: Z(p),
        n,
      });
    }
    if (type === "hit" || type === "impact") {
      const volley = streaks.at(-1);
      if (volley && volley.targets.length < volley.n) volley.targets.push(X(x));
    }
    if (type === "hit" && n >= 20) {
      if (!reduced.matches) slow = 0.32;
      detonation = time;
      shock.position.set(X(x), 0.14, Z(p));
    }
    if (type === "impact" && n === 5) wounded = time;
    if (type === "claim") {
      burst = time;
      ring.position.set(X(x), 0.12, 7);
    }
    if (type === "hit" || type === "impact" || type === "claim") {
      const gold = type === "claim" || (type === "hit" && n >= 20);
      for (let i = 0; i < (gold ? 30 : n) && sparks.length < 240; i++)
        sparks.push({
          start: time,
          x: X(x),
          z: Z(p),
          angle: i * 2.4 + time * 7,
          gold,
        });
    }
  }
  function draw(dt: number) {
    const slowed = Math.min(dt, slow);
    time += dt - slowed * 0.64;
    slow -= slowed;
    const id = game.weapon + game.rank;
    if (
      game.weapon === "minigun" ||
      game.weapon === "tesla" ||
      game.weapon === "laser"
    ) {
      if (custom?.id !== id) {
        custom?.geometry.dispose();
        custom = {
          id,
          geometry: model(true, false, false, game.weapon, game.rank),
        };
      }
      blues.mesh.geometry = custom.geometry;
    } else blues.mesh.geometry = kits[game.weapon];
    const zone = district(game.wave),
      kit = loadout(game.journal.save);
    city.material.uniforms.sky.value.setHex(zone.sky).convertLinearToSRGB();
    city.material.uniforms.accent.value.setHex(zone.edge).convertLinearToSRGB();
    city.material.uniforms.time.value = reduced.matches
      ? 0
      : game.distance * 0.42;
    city.material.uniforms.heat.value = game.tension;
    sun.color.setRGB(1, 1 - 0.09 * game.tension, 1 - 0.16 * game.tension);
    for (const b of dynamic) b.mesh.count = 0;
    lane.position.set(game.x < 0.5 ? -2.35 : 2.35, 0.026, -7);
    for (let i = 0; i < 26; i++)
      trim.add(-4.5 + i * 0.36, 0.04, 7, 0.24, 0.024, 0.055, 0xeaffff);
    for (const side of [-1, 1]) {
      trim.add(side * 4.8, 0.52, 0, 0.09, 0.05, 42, zone.light);
      for (let i = 0; i < 10; i++) {
        const z = i * 3.2 - 18 + (reduced.matches ? 0 : game.distance % 3.2);
        trim.add(side * 5.76, -0.55, z, 1.1, 0.85, 2.1, 0x10142c);
        trim.add(side * 5.72, -0.09, z, 0.72, 0.04, 0.11, zone.edge);
        // Passing service towers with recessed signs outside the crash rails.
        if (i % 3 === 0) {
          const x = side * 6.25;
          trim.add(x, 0.74, z, 1.18, 2.8, 1.65, 0x0b1223);
          trim.add(x, 2.19, z, 0.85, 0.12, 1.31, 0x263452);
          trim.add(x, 2.27, z, 0.12, 0.05, 1, zone.edge);
          for (let j = 0; j < 4; j++)
            trim.add(
              x - side * 0.35,
              0.74 + j * 0.28,
              z + 0.84,
              0.28 + j * 0.12,
              0.08,
              0.05,
              zone.edge,
            );
        }
      }
    }
    for (const shard of game.shards) {
      const x = X(shard.x),
        z = 7 + game.distance - shard.at;
      trim.add(x, 0.48, z, 0.26, 0.48, 0.24, 0x27ffd4);
      trim.add(x, 0.48, z, 0.42, 0.24, 0.28, 0x8affec);
      trim.add(x, 0.48, z, 0.13, 0.28, 0.31, 0xf1ffff);
    }
    if (game.shield) {
      for (let i = 0; i < 22; i++) {
        const t = i * 0.29;
        trim.add(
          X(game.x) + 1.65 * Math.cos(t),
          0.56 + 0.29 * Math.sin(t * 4 + time * 26),
          7 + Math.sin(t),
          0.3,
          0.12,
          0.23,
          i % 3 ? 0x19edff : 0xffffff,
        );
      }
    }
    if (kit)
      for (let i = 0; i < 12; i++) {
        const shift =
          kit.trail === "Glitch ribbon"
            ? 0.21 * Math.sin(i * 3 + time * 12)
            : 0;
        trim.add(
          X(game.x) + shift,
          0.09,
          7.6 + i * 0.29,
          kit.trail === "Monochrome scanline" ? 1.35 : 0.5,
          0.06,
          0.16,
          kit.trail === "Amber ion wake"
            ? 0xff9b18
            : kit.trail === "Monochrome scanline"
              ? 0xffffff
              : 0x29ffff,
        );
      }
    if (game.stage.phase === "breather") {
      const z = 7 + game.distance - LENGTH;
      for (const side of [-1, 1]) {
        const tint = side < 0 ? 0x22ffe6 : 0xff55dc;
        for (const edge of [-1, 1])
          trim.add(side * 2.35 + edge * 2.14, 1.6, z, 0.18, 3.2, 0.4, tint);
        trim.add(side * 2.35, 3.25, z, 4.45, 0.16, 0.35, tint);
        trim.add(side * 2.35, 3.31, z, 3.8, 0.08, 0.18, 0xffffff);
      }
      for (let i = 0; i < 18; i++)
        for (let j = 0; j < 2; j++)
          trim.add(
            (i - 8.5) * 0.48,
            0.06,
            z + j * 0.44,
            0.48,
            0.06,
            0.44,
            (i + j) % 2 ? 0xfff6ce : 0x172541,
          );
      for (const coin of game.pickups) {
        const x = X(coin.x),
          z = 7 + game.distance - coin.at;
        trim.add(x, 0.65, z, 0.84, 0.84, 0.5, 0xffac08);
        trim.add(x, 0.65, z + 0.03, 0.58, 0.98, 0.56, 0xffdc33);
        trim.add(x, 0.7, z + 0.33, 0.15, 0.6, 0.08, 0xffffbb);
      }
    }
    if (!reduced.matches)
      for (let i = 0; i < 7; i++)
        for (const side of [-1, 1])
          trim.add(
            side * 4.57,
            0.07,
            7 - ((i * 3 + 120 - game.distance) % 21),
            0.11,
            0.04,
            0.92,
            0xfff8be,
          );
    function unit(
      blue: boolean,
      x: number,
      z: number,
      s: number,
      i: number,
      explosive = false,
      armored = false,
    ) {
      const boss = s > 2;
      const phase = time * (boss ? 7 : 15) + i * 1.7;
      const stride = Math.sin(phase);
      const bounce = Math.abs(stride) * 0.061;
      for (const side of [-1, 1]) {
        boots.add(
          x + side * 0.135 * s,
          (0.19 + Math.max(0, side * Math.cos(phase)) * 0.1) * s,
          z + stride * side * 0.165 * s,
          0.21 * s,
          0.33 * s,
          0.28 * s,
          blue ? 0x082768 : 0x72142b,
        );
      }
      if (blue && kit) trim.add(x, 1.045, z, 0.4, 0.06, 0.16, kit.visor);
      if (blue && time - fired < 0.068) {
        const f = 1 - (time - fired) / 0.068;
        flashes.add(
          x + 0.21,
          0.59,
          z - 0.82,
          0.36 * f,
          0.36 * f,
          0.75 * f,
          0xff9812,
        );
        flashes.add(
          x + 0.21,
          0.61,
          z - 0.82,
          0.24 * f,
          0.24 * f,
          0.92 * f,
          0xfffbc4,
        );
      }
      shadows.add(x + 0.09 * s, 0.05, z - 0.06 * s, 0.87 * s, 1, 0.72 * s);
      const group = blue
        ? blues
        : boss
          ? brute
          : armored
            ? guards
            : explosive
              ? tanks
              : reds;
      const recoil = reduced.matches
        ? 0
        : blue
          ? Math.max(0, 1 - (time - fired) / 0.085) * 0.085
          : boss
            ? -Math.max(0, 1 - (time - wounded) / 0.13) * 0.21
            : 0;
      group.add(
        x,
        0.075 + bounce * s,
        z + recoil,
        s,
        s,
        s,
        boss && time - wounded < 0.07 ? 0xffab78 : 0xffffff,
      );
    }
    for (const [i, e] of game.enemies.entries()) {
      unit(
        false,
        X(e.x),
        Z(e.progress),
        e.boss ? 3.65 : Math.min(0.97, 5 / game.rules.width),
        i,
        e.explosive,
        e.armored,
      );
    }
    const n = visible(game.count),
      cols = Math.min(8, Math.ceil(Math.sqrt(n * 1.6)));
    for (let i = 0; i < n; i++) {
      const col = i % cols,
        width = Math.min(cols, n - i + col);
      const center = Math.min(
        4.45 - (width - 1) * 0.28,
        Math.max(-4.45 + (width - 1) * 0.28, X(game.x)),
      );
      unit(
        true,
        center + (col - (width - 1) / 2) * 0.56,
        7.22 + Math.floor(i / cols) * 0.64,
        0.78,
        i,
      );
    }
    for (const g of game.gates) {
      const z = Z(g.progress);
      for (const s of [-1, 1]) {
        const x = X(g.x) + s * 1.94;
        trim.add(x, 1, z, 0.21, 2, 0.32, g.weapon ? 0xff8700 : 0x005dff);
        trim.add(
          x,
          1,
          z + 0.17,
          0.09,
          1.95,
          0.04,
          g.weapon ? 0xffef88 : 0x86ffff,
        );
        trim.add(x, 0.17, z, 0.46, 0.34, 0.63, 0x0c408f);
        trim.add(x, 2, z, 0.34, 0.24, 0.4, 0xc7ffff);
      }
      trim.add(X(g.x), 0.06, z, 3.9, 0.08, 0.12, 0x00ddff);
    }
    while (streaks.length && time - streaks[0].start > 0.41) streaks.shift();
    for (const f of streaks) {
      if (f.special && f.rocket) {
        const z = 6.6 - (time - f.start) * Math.max(18, (6.6 - f.end) * 4.2);
        if (z >= f.end) {
          const origin = Math.min(4, Math.max(-4, X(f.x)));
          const x =
            origin +
            (((f.targets[0] ?? origin) - origin) * (6.6 - z)) /
              Math.max(0.01, 6.6 - f.end);
          shots.add(x, 0.8, z, 0.36, 0.32, 0.86, 0x37445d);
          shots.add(x, 0.8, z - 0.47, 0.24, 0.24, 0.25, 0xff3030);
          shots.add(x, 0.8, z + 0.63, 0.28, 0.25, 0.56, 0xff7317);
          shots.add(x, 0.8, z + 0.54, 0.18, 0.28, 0.4, 0xfff4ac);
          for (let j = 0; j < 5; j++) {
            const d = 0.29 + j * 0.025;
            shots.add(
              x + 0.08 * Math.sin(j + time * 30),
              0.78,
              z + 1 + j * 0.26,
              d,
              d,
              0.15,
              0xdce3e8,
            );
          }
        }
        continue;
      }
      for (let i = 0; i < f.n; i++) {
        const z =
          6.75 -
          (time - f.start) * Math.max(26, (6.75 - f.end) * 7.25) +
          (i % 4) * 0.58;
        if (z < f.end || z > 6.85) continue;
        const origin =
          Math.min(3.53, Math.max(-3.53, X(f.x))) +
          ((i % 8) - (Math.min(8, f.n) - 1) / 2) * 0.23 +
          Math.floor(i / 8) * 0.08;
        const aim = f.targets.length ? f.targets[i % f.targets.length] : origin;
        const x =
          origin +
          ((aim - origin) * 0.88 * (6.75 - z)) / Math.max(0.01, 6.75 - f.end);
        shots.add(
          x,
          0.63,
          z,
          f.special || f.boosted ? 0.21 : 0.115,
          0.105,
          f.special || f.boosted ? 1.65 : 1.1,
          f.special ? 0x00bfff : f.boosted ? 0xff5309 : 0xff9b14,
        );
        shots.add(
          x,
          0.64,
          z - 0.15,
          0.108,
          0.14,
          0.74,
          f.special ? 0xffffff : 0xfffb9d,
        );
      }
    }
    while (sparks.length && time - sparks[0].start > 0.42) sparks.shift();
    for (const a of sparks) {
      const t = (time - a.start) / 0.42,
        r = t * (a.gold ? 3 : 1.2) * (0.85 + 0.3 * Math.sin(a.angle * 12)),
        s = 0.18 * (1 - t);
      shots.add(
        a.x + r * Math.cos(a.angle),
        0.3 + Math.sin(t * Math.PI) * 1.5,
        a.z + r * Math.sin(a.angle),
        s,
        s * 2,
        s,
        a.gold ? 0xffdc17 : t < 0.22 ? 0xfff2ac : 0xff4931,
      );
    }
    for (let j = bursts.length - 1; j >= 0; j--) {
      const b = bursts[j],
        t = (time - b.start) / 0.48;
      if (t >= 1) {
        bursts.splice(j, 1);
        continue;
      }
      if (t < 0) continue;
      const r = b.radius * (reduced.matches ? 1 : 1 - (1 - t) ** 3);
      if (t < 0.75)
        waves.add(b.x, 0.12, b.z, r, 1, r, t < 0.32 ? 0xfff499 : 0xff8018);
      if (reduced.matches) continue;
      for (let k = 0; k < 9; k++) {
        const angle = k * 2.4;
        const a = r * (0.18 + 0.075 * k);
        const size =
          b.radius * (0.88 - 0.055 * k) * Math.sin(Math.PI * Math.sqrt(t));
        const shade =
          t < 0.24
            ? k % 2
              ? 0xffaf15
              : 0xffed83
            : t < 0.56
              ? k % 2
                ? 0xff8013
                : 0xfc4210
              : 0x495066;
        flames.add(
          b.x + Math.cos(angle) * a,
          0.45 + t * (1.25 + 0.12 * k),
          b.z + Math.sin(angle) * a,
          size,
          size * 1.22,
          size,
          shade,
        );
      }
    }
    for (const arc of arcs) {
      if (time - arc.start > 0.16) continue;
      const beam = arc.type === "beam";
      let x = arc.x,
        z = arc.fromZ;
      const segments = 14;
      for (let k = 1; k <= segments; k++) {
        const t = k / segments,
          nx =
            arc.x +
            (arc.to - arc.x) * t +
            (beam || reduced.matches || k === segments
              ? 0
              : 0.21 * Math.sin(k * 4.15 + time * 27)),
          nz = arc.fromZ + (arc.z - arc.fromZ) * t;
        const length = Math.hypot(nx - x, nz - z);
        for (const core of [false, true]) {
          const w = core ? 0.058 : beam ? 0.25 : 0.155;
          const i = bolts.mesh.count++;
          matrix
            .makeRotationY(Math.atan2(nx - x, nz - z))
            .scale(vector.set(w, w, length + 0.05))
            .setPosition((x + nx) / 2, core ? 1.03 : 0.95, (z + nz) / 2);
          bolts.mesh.setMatrixAt(i, matrix);
          bolts.mesh.setColorAt(
            i,
            color.setHex(
              core
                ? 0xedffff
                : beam
                  ? 0x00eeff
                  : arc.type === "link"
                    ? 0xbb45ff
                    : 0x00aaff,
            ),
          );
        }
        x = nx;
        z = nz;
      }
    }
    const elapsed = time - detonation;
    shock.visible = !reduced.matches && elapsed < 0.48;
    if (shock.visible) {
      const k = elapsed / 0.48;
      shock.scale.setScalar(0.34 + 4.4 * (1 - (1 - k) ** 3));
      shock.material.opacity = (1 - k) ** 2;
    }
    ring.visible = time - burst < 0.5;
    ring.scale.setScalar(0.35 + (time - burst) * 7);
    ring.material.opacity = 1 - (time - burst) * 2;
    for (const b of dynamic) b.upload();
    renderer.render(scene, camera);
  }
  return {
    project,
    draw,
    effect,
    stats: () => ({
      ...renderer.info.render,
      tanks: tanks.mesh.count,
      bursts: waves.mesh.count,
      arcs: bolts.mesh.count,
      guards: guards.mesh.count,
      units:
        guards.mesh.count +
        tanks.mesh.count +
        reds.mesh.count +
        blues.mesh.count +
        brute.mesh.count,
      bullets: shots.mesh.count,
    }),
  };
}
