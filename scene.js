/* 晴雨保险行 · 场景渲染
   水墨分层远景 + 剪影人物（轮廓光）+ 实时光影 / 雾 / 雨。全部用 Canvas 实时绘制，无图片素材。
   对外接口见文件末尾 window.Scene。 */
(() => {
  "use strict";
  const W = 400, WORLD_H = 540, G = 478;      // 逻辑宽度、世界高度、街面脚底线
  const TAU = Math.PI * 2;
  let cv, ctx, k = 1, H = WORLD_H, dy = 0;
  let groundFrac = 0.6, groundTarget = 0.6;      // 街面在屏幕上的高度比例（镜头上下摇）

  // ---------- 小工具 ----------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const frac = (x) => x - Math.floor(x);
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  function mulberry(seed) {
    return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x) => { const i = Math.floor(x), f = x - i; return lerp(hash(i), hash(i + 1), ease(f)); };
  const ridge = (x) => { let v = 0, a = 1, f = 1, n = 0;
    for (let o = 0; o < 4; o++) { v += a * (1 - Math.abs(noise(x * f) * 2 - 1)); n += a; a *= 0.5; f *= 2.1; }
    return Math.pow(v / n, 1.6); };

  // ---------- 色板 ----------
  const PAL = {
    day: { skyTop: "#8fb0c4", skyBot: "#ece4d2", sun: "#fff4d8", sunA: 0.85, sunX: 74, sunY: 118, stars: 0,
      fog: "#dfe1d8", m0: "#a3b1b2", m1: "#8a9b9b", m2: "#6c7f7c", m3: "#53655f",
      field: "#a9ad8c", wall: "#efebe2", roof: "#3c3f47", ground: "#c3bba9", ground2: "#a59c88",
      ink: "#34343e", rim: "#fff3d2", rimA: 0.9, lx: -0.75, ly: -0.65, lamp: 0.15,
      willow: "#3d4b3d", grade: "#f6dcae", gradeA: 0.10, cloud: "#ffffff", cloudA: 0.75, shadowA: 0.32, beams: 1, mist: 0.35 },
    overcast: { skyTop: "#7d8b96", skyBot: "#c9cdc8", sun: "#f4f1e6", sunA: 0.25, sunX: 74, sunY: 118, stars: 0,
      fog: "#bcc2bf", m0: "#909ca1", m1: "#7d8a8f", m2: "#69767a", m3: "#535f62",
      field: "#8b917f", wall: "#dcdcd6", roof: "#363a42", ground: "#a7a69c", ground2: "#8a897f",
      ink: "#2c2d35", rim: "#eef0ea", rimA: 0.55, lx: -0.4, ly: -0.9, lamp: 0.35,
      willow: "#34403a", grade: "#9fb3c0", gradeA: 0.10, cloud: "#c4c9cc", cloudA: 0.95, shadowA: 0.16, beams: 0.15, mist: 0.6 },
    dusk: { skyTop: "#34405f", skyBot: "#f0a46a", sun: "#ffd08c", sunA: 0.95, sunX: 92, sunY: 292, stars: 0.1,
      fog: "#c99883", m0: "#8f7b88", m1: "#715f70", m2: "#544759", m3: "#3a3141",
      field: "#6d5a56", wall: "#d9c3b6", roof: "#2c2731", ground: "#82706a", ground2: "#5f504e",
      ink: "#1d1a22", rim: "#ffb46c", rimA: 1, lx: 0.95, ly: -0.3, lamp: 1,
      willow: "#2a2430", grade: "#ff9a5c", gradeA: 0.12, cloud: "#ffc49a", cloudA: 0.6, shadowA: 0.22, beams: 0.7, mist: 0.5 },
    night: { skyTop: "#0e1424", skyBot: "#2f3753", sun: "#e3e9ff", sunA: 0.55, sunX: 96, sunY: 96, stars: 1,
      fog: "#3a4260", m0: "#39425e", m1: "#2f3753", m2: "#262d45", m3: "#1d2337",
      field: "#262c3e", wall: "#6f7690", roof: "#161a26", ground: "#3a3f52", ground2: "#2a2e3d",
      ink: "#0b0c12", rim: "#ffbf78", rimA: 1, lx: 0.95, ly: -0.2, lamp: 1,
      willow: "#151a24", grade: "#3a5490", gradeA: 0.16, cloud: "#4a5372", cloudA: 0.45, shadowA: 0.08, beams: 0, mist: 0.55 },
    rain: { skyTop: "#151b27", skyBot: "#3a4556", sun: "#ffffff", sunA: 0, sunX: 74, sunY: 140, stars: 0,
      fog: "#46505f", m0: "#3c4656", m1: "#333c4b", m2: "#2a3240", m3: "#212835",
      field: "#283030", wall: "#7d8594", roof: "#161a22", ground: "#3a4049", ground2: "#272b33",
      ink: "#0b0d12", rim: "#ffc283", rimA: 0.85, lx: 0.9, ly: -0.4, lamp: 1,
      willow: "#141a1c", grade: "#3f5d80", gradeA: 0.16, cloud: "#4c5668", cloudA: 0.95, shadowA: 0.06, beams: 0, mist: 0.85 },
    dawn: { skyTop: "#5d6a8c", skyBot: "#f7c99a", sun: "#ffe0aa", sunA: 1, sunX: 64, sunY: 262, stars: 0.12,
      fog: "#ebcdb4", m0: "#a796a4", m1: "#8a7c90", m2: "#6c6276", m3: "#51485a",
      field: "#998a78", wall: "#efe0d0", roof: "#38333e", ground: "#b5a291", ground2: "#8b7a6c",
      ink: "#28232e", rim: "#ffd59a", rimA: 1, lx: -0.95, ly: -0.3, lamp: 0.5,
      willow: "#302c37", grade: "#ffbf86", gradeA: 0.13, cloud: "#ffd6bd", cloudA: 0.75, shadowA: 0.26, beams: 1.2, mist: 0.95 },
  };
  const toEnv = (p) => { const o = {}; for (const key in p) o[key] = typeof p[key] === "string" ? hex(p[key]) : p[key]; return o; };
  const ENV = {}; for (const key in PAL) ENV[key] = toEnv(PAL[key]);
  function blend(a, b, t) {
    const o = {};
    for (const key in a) o[key] = Array.isArray(a[key]) ? mix(a[key], b[key], t) : lerp(a[key], b[key], t);
    return o;
  }
  const env = JSON.parse(JSON.stringify(ENV.day));
  env.rain = 0; env.wet = 0; env.fest = 0;
  let target = Object.assign(JSON.parse(JSON.stringify(ENV.day)), { rain: 0, wet: 0, fest: 0 });
  let envRate = 1.4;
  let envVer = 0;                       // 环境色变化计数：静止时复用缓存的渐变与染色贴图
  function stepEnv(dt) {
    const t = 1 - Math.exp(-dt * envRate);
    const s0 = env.skyTop[0] + env.skyBot[1] + env.fog[2] + env.ground[0] + env.cloud[1] + env.m2[2] + env.wet * 50 + env.sunY + env.lamp * 50;
    for (const key in target) {
      if (key === "wet") { env.wet = lerp(env.wet, target.wet, 1 - Math.exp(-dt * (target.wet > env.wet ? 0.9 : 0.12))); continue; }
      if (Array.isArray(target[key])) env[key] = mix(env[key], target[key], t);
      else env[key] = lerp(env[key], target[key], t);
    }
    const s1 = env.skyTop[0] + env.skyBot[1] + env.fog[2] + env.ground[0] + env.cloud[1] + env.m2[2] + env.wet * 50 + env.sunY + env.lamp * 50;
    if (Math.abs(s1 - s0) > 0.01) envVer++;
  }

  // ---------- 尺寸 ----------
  let grain = null;
  function resize() {
    if (!cv) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    k = cv.width / W;
    H = (W * r.height) / r.width;
    dy = groundFrac * H - G;          // 街面放在屏幕的 groundFrac 处，上下都由场景铺满
    if (!grain) buildGrain();
  }
  function buildGrain() {
    const g = document.createElement("canvas"); g.width = g.height = 180;
    const gc = g.getContext("2d"); const id = gc.createImageData(180, 180); const r = mulberry(7);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = 128 + (r() - 0.5) * 90; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255;
    }
    gc.putImageData(id, 0, 0);
    grain = ctx.createPattern(g, "repeat");
  }

  // ================= 人物 =================
  function ik(ax, ay, tx, ty, l1, l2, bend) {
    let dx = tx - ax, dy2 = ty - ay; let d = Math.hypot(dx, dy2) || 0.001; const m = l1 + l2 - 0.01;
    if (d > m) { dx *= m / d; dy2 *= m / d; d = m; }
    const th = Math.atan2(dy2, dx);
    const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const an = th - bend * a;
    return { ex: ax + Math.cos(an) * l1, ey: ay + Math.sin(an) * l1, hx: ax + dx, hy: ay + dy2 };
  }
  function xAtY(pts, y) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      if ((y >= y1 && y <= y2) || (y <= y1 && y >= y2)) return lerp(x1, x2, (y - y1) / ((y2 - y1) || 1e-6));
    }
    return pts[pts.length - 1][0];
  }

  // 造型：robe 长衫/短打，hat 头饰，prop 手持物
  const LOOKS = {
    farmer: { robe: "short", hat: "straw", prop: "pole" },
    bride: { robe: "long", slim: true, hat: "crown", prop: "roundfan", stride: 84 },
    washer: { robe: "short", slim: true, hat: "bun", prop: "tub" },
    melon: { robe: "short", hat: "towel", prop: "melon" },
    opera: { robe: "long", hat: "pheasant", prop: null },
    kite: { robe: "short", hat: "boy", prop: "kite" },
    mason: { robe: "short", hat: "wrap", prop: "bricks" },
    scholar: { robe: "long", hat: "cap", prop: "book" },
    elder: { robe: "long", hat: "round", prop: "cane", beard: true, stride: 86 },
    gambler: { robe: "long", hat: "round", prop: "foldfan", boss: true },
    tiny: { robe: "long", slim: true, hat: "flower", prop: "parasol", boss: true, stride: 88 },
    allin: { robe: "long", fat: true, hat: "round", prop: "abacus", boss: true },
    apprentice: { robe: "short", hat: "boy", prop: "book" },
    keeper: { robe: "long", hat: "cap", prop: null },
  };

  // 身体语言
  const GEST = {
    bow: { dur: 1.3, f(a, g, e) { g.lean += 0.34 * e; g.hy += 1.5 * e; const w = clamp(e * 1.8, 0, 1); g.hand[0] = { x: 15, y: 13, w }; g.hand[1] = { x: 12, y: 14, w }; } },
    shake: { dur: 1.15, f(a, g, e) { g.hx += Math.sin(a.t * 21) * 1.9 * e; g.lean -= 0.06 * e; g.hand[0] = { x: 17 + 7 * Math.sin(a.t * 12), y: -3, w: e }; } },
    shock: { dur: 0.85, f(a, g, e) { const j = a.t < 0.36 ? Math.sin((Math.PI * a.t) / 0.36) : 0; g.hipY -= 8 * j; g.lean -= 0.13 * e; g.hand[0] = { x: 11, y: -24, w: e }; g.hand[1] = { x: -3, y: -21, w: e }; } },
    count: { dur: 1.9, f(a, g, e) { const tp = Math.sin(a.t * 13); g.hand[0] = { x: 24, y: 27 - Math.max(0, tp) * 6, w: e }; g.hand[1] = { x: 17, y: 29 - Math.max(0, -tp) * 6, w: e }; g.lean += 0.14 * e; g.hy += 2.5 * e; } },
    cheer: { dur: 1.1, f(a, g, e) { const j = Math.sin(Math.PI * clamp(a.t / 0.45, 0, 1)); g.hipY -= 7 * j; g.hand[0] = { x: 9, y: -32, w: e }; g.hand[1] = { x: -5, y: -29, w: e }; } },
    point: { hold: true, f(a, g, e) { g.lean += 0.07 * e; g.hand[0] = { x: 31, y: -5, w: e }; } },
    stamp: { dur: 0.85, f(a, g) {
      const K = [[0, 8, 22], [0.28, 13, -18], [0.38, 27, 30], [0.62, 27, 30], [0.85, 8, 22]];
      let i = 0; while (i < K.length - 2 && a.t > K[i + 1][0]) i++;
      const [t0, x0, y0] = K[i], [t1, x1, y1] = K[i + 1]; const u = clamp((a.t - t0) / (t1 - t0), 0, 1), e = ease(u);
      const w = a.t < 0.1 ? a.t / 0.1 : a.t > 0.75 ? Math.max(0, (0.85 - a.t) / 0.1) : 1;
      g.hand[0] = { x: lerp(x0, x1, e), y: lerp(y0, y1, e), w }; g.lean += 0.1 * w * (a.t > 0.3 ? 1 : 0.4);
      if (!a.hit && a.t >= 0.38) { a.hit = true; a.onHit && a.onHit(); }
    } },
  };

  const BUSY = { pole: [1, 1], melon: [1, 1], bricks: [1, 1], abacus: [1, 1], parasol: [1, 0], roundfan: [1, 0],
    foldfan: [1, 0], cane: [1, 0], kite: [1, 0], tub: [0, 1], book: [0, 1] };

  class Fig {
    constructor(look, opts) {
      const L = LOOKS[look] || LOOKS.farmer;
      Object.assign(this, { key: look, look: L, x: -60, y: G, s: 0.86, dir: 1, faceS: 1, faceFrom: 1, faceT: 1, v: 0,
        vmax: 100, stride: L.stride || 100, Le: 100, phase: Math.random(), amp: 0, t: Math.random() * 10, target: null,
        hemF: 9, hemB: -11, hvF: 0, hvB: 0, th: [0, 0], om: [0, 0], lastV: 0, fogMix: 0, rim: true,
        ribbon: 0, ribbonV: 0, kx: 0, kvx: 0, acts: [], layer: "street", dead: false, wisps: [] }, opts || {});
      if (opts && opts.dir) this.faceS = opts.dir;
      this.cv = document.createElement("canvas");
      this.c = this.cv.getContext("2d");
      this.pose(0, 0);
    }
    async walkTo(x, speed) {
      if (speed) this.vmax = speed;
      const d = Math.sign(x - this.x) || this.dir;
      if (d !== this.dir) await this.turn(d);
      if (this.dead) return;
      return new Promise((r) => { this.target = x; this.res = r; });
    }
    turn(d) {
      return new Promise((r) => {
        if (d === this.dir) return r();
        this.dir = d; this.faceFrom = this.faceS; this.faceT = 0; this.turnRes = r;
      });
    }
    face(d) { return this.turn(d); }
    act(name, opts = {}) {
      const def = GEST[name]; if (!def) return Promise.resolve();
      this.acts = this.acts.filter((a) => a.name !== name);
      return new Promise((res) => this.acts.push({ name, def, t: 0, rt: 0, release: false, res, onHit: opts.onHit }));
    }
    release(name) { this.acts.forEach((a) => { if (a.name === name) a.release = true; }); }
    remove() { this.dead = true; if (this.res) { const r = this.res; this.res = null; r(); } }
    update(dt) {
      this.t += dt;
      if (this.faceT < 1) {
        this.faceT = Math.min(1, this.faceT + dt / 0.34);
        this.faceS = lerp(this.faceFrom, this.dir, easeIO(this.faceT));
        if (this.faceT >= 1 && this.turnRes) { const r = this.turnRes; this.turnRes = null; r(); }
      }
      let vt = 0, dist = 0;
      if (this.target != null && this.faceT >= 1) {
        dist = (this.target - this.x) * this.dir;
        if (dist > 0.2) vt = Math.min(this.vmax, Math.sqrt(2 * 150 * dist));
        else this.target = null;
      }
      this.v += (vt - this.v) * Math.min(1, dt * (vt > this.v ? 3 : 8));
      if (this.target == null && this.v < 0.6) this.v = 0;
      let dx = this.v * dt;
      if (this.target != null) dx = Math.min(dx, Math.max(0, dist));
      this.x += dx * this.dir;
      if (this.target == null && this.v === 0 && this.res) { const r = this.res; this.res = null; r(); }

      const sp = this.v / this.vmax;
      this.Le = this.stride * clamp(sp, 0.32, 1);
      this.phase += dx / this.s / this.Le;
      this.amp += (clamp(sp / 0.35, 0, 1) - this.amp) * Math.min(1, dt * 6);

      for (const a of this.acts) { a.t += dt; if (a.release) a.rt += dt; }
      this.acts = this.acts.filter((a) => {
        const done = a.def.hold ? a.release && a.rt >= 0.3 : a.t >= a.def.dur;
        if (done) a.res();
        return !done;
      });
      const acc = (this.v - this.lastV) / Math.max(dt, 1e-4); this.lastV = this.v;
      this.pose(dt, acc / this.s);
      if (this.look.boss) this.stepWisps(dt);
    }
    gest() {
      const g = { lean: 0, hipY: 0, hx: 0, hy: 0, hand: [null, null] };
      for (const a of this.acts) {
        let e;
        if (a.def.hold) e = ease(clamp(a.t / 0.3, 0, 1)) * (a.release ? 1 - ease(clamp(a.rt / 0.3, 0, 1)) : 1);
        else e = Math.pow(Math.sin(Math.PI * clamp(a.t / a.def.dur, 0, 1)), 0.6);
        a.def.f(a, g, e);
      }
      return g;
    }
    pose(dt, accU) {
      const a = this.amp, ph = this.phase, L = this.Le, t = this.t, lk = this.look;
      const gs = this.gest();
      const bob = 1.8 * a * Math.cos(TAU * 2 * (ph - 0.3));
      const breathe = Math.sin(t * 1.7) * (1 - a);
      const sway = Math.sin(t * 0.55) * 1.4 * (1 - a);
      const P = { bob, breathe };
      P.hip = [sway, -72 + bob + breathe * 0.25 + gs.hipY];
      P.feet = []; P.knees = []; P.pitch = [];
      for (let i = 0; i < 2; i++) {
        const s = frac(ph + i * 0.5);
        let rx, ry = 0, pitch = 0;
        if (s < 0.6) {
          rx = L * (0.3 - s);
          if (s < 0.1) pitch = -0.22 * (1 - s / 0.1);
          else if (s > 0.44) pitch = 0.5 * ((s - 0.44) / 0.16);
        } else {
          const u = (s - 0.6) / 0.4;
          rx = -0.3 * L + L * ease(u) - 0.4 * L * u;
          ry = -(5 + L * 0.04) * Math.sin(Math.PI * u);
          pitch = lerp(0.5, -0.22, ease(u));
        }
        const stand = i === 0 ? 4 : -5;
        let ax = lerp(stand, rx, a), ay = -4 + ry * a; pitch *= a;
        if (pitch > 0 && ry === 0) {
          const px = ax + 11;
          ax = px - 11 * Math.cos(pitch) + 4 * Math.sin(pitch);
          ay = -11 * Math.sin(pitch) - 4 * Math.cos(pitch);
        }
        const j = ik(P.hip[0] + (i ? -2 : 2), P.hip[1], ax, ay - (gs.hipY < 0 ? -gs.hipY * 0.6 : 0), 35, 34, 1);
        P.knees.push([j.ex, j.ey]); P.feet.push([j.hx, j.hy]); P.pitch.push(pitch);
      }
      const lean = 0.035 + 0.06 * a + gs.lean;
      P.neck = [P.hip[0] + Math.sin(lean) * 45, P.hip[1] - Math.cos(lean) * 45 + breathe * 0.5];
      const nod = Math.sin(t * 0.9) * 0.6 * (1 - a);
      P.head = [P.neck[0] + 3.5 + Math.sin(lean) * 4 + gs.hx, P.neck[1] - 13 + 0.8 * a * Math.cos(TAU * 2 * (ph - 0.38)) + nod + gs.hy];
      P.sh = [P.neck[0] - 1, P.neck[1] + 6];

      P.arms = [];
      for (let j = 0; j < 2; j++) {
        const sw = 0.4 * a * Math.cos(TAU * (ph + (j === 0 ? 0.5 : 0))) + (1 - a) * (0.05 + 0.025 * Math.sin(t * 1.1 + j));
        const bend = 0.22 + 0.4 * Math.max(0, sw) + (1 - a) * 0.05;
        const a1 = Math.PI / 2 - sw - lean * 0.5, a2 = a1 - bend;
        const ex = P.sh[0] + Math.cos(a1) * 25, ey = P.sh[1] + Math.sin(a1) * 25;
        P.arms.push({ ex, ey, hx: ex + Math.cos(a2) * 23, hy: ey + Math.sin(a2) * 23 });
      }
      const hold = (j, tx, ty, bend = -1) => { const r = ik(P.sh[0], P.sh[1], tx, ty, 25, 23, bend); P.arms[j] = r; };
      const [nx, ny] = P.neck;
      switch (lk.prop) {
        case "pole": {
          const py = P.sh[1] - 4;
          P.pole = { y: py, x1: P.sh[0] - 50, x2: P.sh[0] + 50, sag: 2 + 3 * a * Math.cos(TAU * 2 * (ph - 0.1)) };
          hold(0, P.sh[0] + 20, py + 1); hold(1, P.sh[0] - 20, py + 1, 1);
          for (let i = 0; i < 2; i++) {
            const l = 40, g = 860;
            const f = -(g / l) * Math.sin(this.th[i]) - (accU / l) * Math.cos(this.th[i]) - 2.2 * this.om[i] + 9 * a * Math.sin(TAU * 2 * ph + i);
            this.om[i] += f * dt; this.th[i] += this.om[i] * dt;
          }
          break;
        }
        case "parasol": {
          const hx = nx + 10, hy = ny + 18; hold(0, hx, hy);
          P.umb = { bx: hx + 1, by: hy + 6, tx: hx - 26, ty: P.head[1] - 22, tilt: -0.55 + 0.03 * Math.sin(t * 1.3), R: 34, col: ["#e7a5b5", "#a8506a"] };
          break;
        }
        case "roundfan": hold(0, nx + 12, ny + 14); P.fan = { kind: "round" }; break;
        case "foldfan": hold(0, P.sh[0] + 17, P.sh[1] + 3 + Math.sin(t * 5) * 3); P.fan = { kind: "fold", ang: -0.6 + Math.sin(t * 5) * 0.25 }; break;
        case "tub": hold(1, P.hip[0] + 16, P.hip[1] - 4, 1); P.tub = true; break;
        case "melon": hold(0, nx + 15, ny + 24); hold(1, nx + 11, ny + 26); P.melon = [nx + 17, ny + 21]; break;
        case "bricks": hold(0, nx + 14, ny + 26); hold(1, nx + 10, ny + 28); P.bricks = [nx + 15, ny + 22]; break;
        case "abacus": hold(0, nx + 18, ny + 22); hold(1, nx + 12, ny + 24); P.abacus = [nx + 20, ny + 18]; break;
        case "book": hold(1, P.sh[0] + 6, P.sh[1] + 22, 1); P.book = true; break;
        case "cane": {
          const hx = P.sh[0] + 18 + 6 * a * Math.cos(TAU * (ph + 0.5)), hy = P.hip[1] + 2;
          hold(0, hx, hy); P.cane = [hx, hy];
          break;
        }
        case "kite": {
          hold(0, P.sh[0] + 16, P.sh[1] - 12);
          const tx = -30 - this.v / this.s * 0.25, f = (tx - this.kx) * 40 - this.kvx * 5;
          this.kvx += f * dt; this.kx += this.kvx * dt;
          P.kite = { x: P.sh[0] + 6 + this.kx, y: P.sh[1] - 62 + Math.sin(t * 1.6) * 4, a: 0.25 + Math.sin(t * 1.2) * 0.12 };
          break;
        }
      }
      // 手势覆盖手臂（手里拿着东西的那只手不动，免得东西悬空）
      const busy = BUSY[lk.prop] || [0, 0];
      for (let j = 0; j < 2; j++) {
        const o = gs.hand[j]; if (!o || o.w <= 0.001 || busy[j]) continue;
        const cur = P.arms[j];
        hold(j, lerp(cur.hx, P.sh[0] + o.x, o.w), lerp(cur.hy, P.sh[1] + o.y, o.w));
      }

      // 衣摆弹簧
      const long = lk.robe === "long";
      P.hemY = long ? -15 : P.hip[1] + 17;
      const legX = (i) => xAtY([P.hip, P.knees[i], P.feet[i]], P.hemY);
      const fx = Math.max(legX(0), legX(1)), bx = Math.min(legX(0), legX(1));
      const fat = lk.fat ? 4 : 0;
      const tf = fx + (long ? (lk.slim ? 10 : 12) : 9) + fat, tb = bx - (long ? (lk.slim ? 11 : 13) : 9) - fat;
      if (dt > 0) {
        this.hvF += ((tf - this.hemF) * 230 - this.hvF * 15) * dt; this.hemF += this.hvF * dt;
        this.hvB += ((tb - this.hemB) * 230 - this.hvB * 15) * dt; this.hemB += this.hvB * dt;
        const rt = clamp(-0.25 - (this.v / this.s) * 0.008 - 0.12 * a * Math.sin(TAU * 2 * ph), -1.2, 0.2);
        this.ribbonV += ((rt - this.ribbon) * 60 - this.ribbonV * 7) * dt; this.ribbon += this.ribbonV * dt;
      } else { this.hemF = tf; this.hemB = tb; }
      P.hemF = this.hemF; P.hemB = this.hemB;
      this.P = P;
    }

    // 剪影（单色）
    shape(c, col, far) {
      const P = this.P, lk = this.look;
      c.lineCap = "round"; c.lineJoin = "round";
      const leg = (i, w1, w2) => {
        const [hx, hy] = P.hip, [kx, ky] = P.knees[i], [fx, fy] = P.feet[i];
        c.lineWidth = w1; c.beginPath(); c.moveTo(hx + (i ? -2 : 2), hy); c.lineTo(kx, ky); c.stroke();
        c.lineWidth = w2; c.beginPath(); c.moveTo(kx, ky); c.lineTo(fx, fy); c.stroke();
        c.save(); c.translate(fx, fy); c.rotate(P.pitch[i]);
        c.beginPath(); c.moveTo(-4, -3); c.quadraticCurveTo(3, -4, 8, -0.5); c.quadraticCurveTo(13, 1.5, 12, 4);
        c.lineTo(-4.5, 4); c.quadraticCurveTo(-6, 1, -4, -3); c.fill(); c.restore();
      };
      const arm = (j, sleeve) => {
        const A = P.arms[j];
        c.lineWidth = sleeve ? 10 : 8.5; c.beginPath(); c.moveTo(P.sh[0], P.sh[1]); c.lineTo(A.ex, A.ey); c.stroke();
        c.lineWidth = sleeve ? 8.5 : 7; c.beginPath(); c.moveTo(A.ex, A.ey); c.lineTo(A.hx, A.hy); c.stroke();
        if (sleeve) {
          const mx = lerp(A.ex, A.hx, 0.75), my = lerp(A.ey, A.hy, 0.75);
          c.beginPath(); c.moveTo(A.ex, A.ey); c.quadraticCurveTo(mx - 3, my + 10, mx + 2, my + 4); c.lineTo(mx, my); c.closePath(); c.fill();
        }
        c.beginPath(); c.arc(A.hx, A.hy, 3.6, 0, TAU); c.fill();
      };
      const long = lk.robe === "long";
      const lw = long ? [9, 7.5] : lk.slim ? [10, 8] : [12, 9.5];
      c.fillStyle = c.strokeStyle = far;
      leg(1, lw[0], lw[1]); arm(1, long);
      if (P.pole) this.basket(c, 0);
      if (P.book) { c.save(); c.translate(P.sh[0] + 5, P.sh[1] + 14); c.rotate(0.25); c.fillRect(-9, -4, 18, 8); c.restore(); }
      c.fillStyle = c.strokeStyle = col;
      leg(0, lw[0], lw[1]);
      const [nx, ny] = P.neck, [hx, hy] = P.hip, hemY = P.hemY, hf = P.hemF, hb = P.hemB, br = P.breathe;
      const slim = lk.slim ? -2 : 0, fat = lk.fat ? 6 : 0;
      c.beginPath();
      c.moveTo(nx - 4, ny);
      c.quadraticCurveTo(nx + 7, ny + 1, nx + 10 + slim + fat * 0.3, ny + 8);
      c.quadraticCurveTo(nx + 13 + br * 0.6 + slim + fat, ny + 24, hx + 9 + slim + fat * 0.8, hy - 2);
      c.quadraticCurveTo(lerp(hx + 9, hf, 0.6) + 2, lerp(hy, hemY, 0.5), hf, hemY);
      c.quadraticCurveTo((hf + hb) / 2, hemY + (long ? 5 : 3), hb, hemY);
      c.quadraticCurveTo(lerp(hx - 11, hb, 0.6) - 2, lerp(hy, hemY, 0.5), hx - 11 - slim - fat * 0.4, hy);
      c.quadraticCurveTo(nx - 13 - slim - fat * 0.4, ny + 20, nx - 9, ny + 4);
      c.closePath(); c.fill();
      c.lineWidth = 7; c.beginPath(); c.moveTo(nx, ny + 2); c.lineTo(P.head[0] - 2, P.head[1] + 6); c.stroke();
      const [qx, qy] = P.head;
      c.beginPath(); c.ellipse(qx, qy, 9.6, 10.8, 0.08, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(qx + 8.5, qy - 2); c.lineTo(qx + 11.6, qy + 2.6); c.lineTo(qx + 8.4, qy + 3.6); c.fill();
      c.beginPath(); c.moveTo(qx + 4, qy + 7); c.quadraticCurveTo(qx + 9, qy + 9, qx + 7.5, qy + 5); c.fill();
      if (lk.beard) { c.beginPath(); c.moveTo(qx + 2, qy + 6); c.quadraticCurveTo(qx + 9, qy + 9, qx + 6, qy + 22 + Math.sin(this.t * 2) * 0.8); c.quadraticCurveTo(qx + 2, qy + 14, qx + 2, qy + 6); c.fill(); }
      this.hat(c, qx, qy);
      if (P.pole) {
        const p = P.pole;
        c.lineWidth = 3; c.beginPath(); c.moveTo(p.x1, p.y + p.sag); c.quadraticCurveTo(P.sh[0], p.y - p.sag * 0.6, p.x2, p.y + p.sag); c.stroke();
        this.basket(c, 1);
      }
      if (P.umb) { c.lineWidth = 1.8; c.beginPath(); c.moveTo(P.umb.bx, P.umb.by); c.lineTo(P.umb.tx, P.umb.ty); c.stroke(); }
      if (P.tub) { const A = P.arms[1]; c.beginPath(); c.ellipse(A.hx + 4, A.hy - 2, 15, 6, -0.08, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(A.hx + 2, A.hy - 7, 11, 5, 0, Math.PI, TAU); c.fill(); }
      if (P.cane) { c.lineWidth = 2.4; c.beginPath(); c.moveTo(P.cane[0] - 1, P.cane[1] - 4); c.lineTo(P.cane[0] + 5, -1); c.stroke(); }
      if (P.kite) { c.lineWidth = 0.7; c.beginPath(); c.moveTo(P.arms[0].hx, P.arms[0].hy); c.quadraticCurveTo(P.kite.x + 10, P.arms[0].hy - 10, P.kite.x, P.kite.y + 10); c.stroke(); }
      if (P.fan && P.fan.kind === "round") { const A = P.arms[0]; c.lineWidth = 1.6; c.beginPath(); c.moveTo(A.hx, A.hy); c.lineTo(A.hx + 3, A.hy - 9); c.stroke(); }
      arm(0, long);
    }
    hat(c, qx, qy) {
      const h = this.look.hat, rb = this.ribbon;
      const ribbons = (x1, y1, n, l) => {
        c.lineWidth = 2.2;
        for (let i = 0; i < n; i++) {
          const an = Math.PI / 2 + 0.5 - rb * (1 + i * 0.25);
          c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(x1 - 6, y1 + 8, x1 - Math.cos(an) * (l + i * 5), y1 + Math.sin(an) * (l + i * 5)); c.stroke();
        }
      };
      const bun = () => { c.beginPath(); c.ellipse(qx - 7, qy - 9, 7, 6, -0.4, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(qx - 2, qy - 4, 11, 8.5, 0, Math.PI, TAU); c.fill(); };
      switch (h) {
        case "straw":
          c.save(); c.translate(qx + 1, qy - 4); c.rotate(-0.06 + this.P.bob * 0.01);
          c.beginPath(); c.moveTo(-27, 3); c.quadraticCurveTo(-8, -6, 0, -17); c.quadraticCurveTo(8, -6, 28, 3); c.quadraticCurveTo(0, 6, -27, 3); c.fill(); c.restore();
          break;
        case "bun": bun(); c.lineWidth = 1.4; c.beginPath(); c.moveTo(qx - 17, qy - 13); c.lineTo(qx + 1, qy - 7); c.stroke(); break;
        case "flower": bun(); break;
        case "crown":
          bun();
          c.beginPath(); c.moveTo(qx - 12, qy - 8); c.lineTo(qx - 6, qy - 20); c.lineTo(qx, qy - 13); c.lineTo(qx + 5, qy - 21); c.lineTo(qx + 9, qy - 7); c.closePath(); c.fill();
          c.lineWidth = 0.8;
          for (let i = 0; i < 4; i++) { const x = qx - 10 + i * 6, sw = Math.sin(this.t * 3 + i) * 1.2 * (0.4 + this.amp);
            c.beginPath(); c.moveTo(x, qy - 7); c.lineTo(x + sw, qy + 3); c.stroke(); c.beginPath(); c.arc(x + sw, qy + 4, 1.3, 0, TAU); c.fill(); }
          break;
        case "cap":
          c.beginPath(); c.moveTo(qx - 10, qy - 3); c.lineTo(qx - 9, qy - 15); c.lineTo(qx + 7, qy - 16); c.lineTo(qx + 10, qy - 4); c.closePath(); c.fill();
          ribbons(qx - 9, qy - 12, 2, 22);
          break;
        case "round":
          c.beginPath(); c.ellipse(qx, qy - 6, 10.5, 8, 0, Math.PI, TAU); c.fill(); c.fillRect(qx - 11, qy - 7, 22, 2.5);
          c.beginPath(); c.arc(qx, qy - 15, 2, 0, TAU); c.fill();
          break;
        case "towel":
          c.fillRect(qx - 10, qy - 8, 20, 4); c.beginPath(); c.ellipse(qx - 1, qy - 10, 10, 4, 0, Math.PI, TAU); c.fill();
          ribbons(qx - 9, qy - 6, 2, 11);
          break;
        case "wrap":
          c.beginPath(); c.ellipse(qx - 1, qy - 7, 11, 6, 0, Math.PI, TAU); c.fill(); c.fillRect(qx - 11, qy - 8, 22, 3);
          c.beginPath(); c.arc(qx - 10, qy - 7, 3, 0, TAU); c.fill();
          break;
        case "boy":
          c.beginPath(); c.arc(qx - 2, qy - 13, 4.5, 0, TAU); c.fill();
          c.beginPath(); c.ellipse(qx - 1, qy - 5, 10, 7, 0, Math.PI, TAU); c.fill();
          break;
        case "pheasant": {
          c.beginPath(); c.moveTo(qx - 11, qy - 3); c.quadraticCurveTo(qx - 4, qy - 20, qx + 9, qy - 9); c.lineTo(qx + 10, qy - 3); c.closePath(); c.fill();
          c.beginPath(); c.arc(qx + 2, qy - 14, 3.5, 0, TAU); c.fill();
          c.lineWidth = 1.6;
          for (let i = 0; i < 2; i++) {
            const sw = rb * 14 + Math.sin(this.t * 1.4 + i) * 4;
            c.beginPath(); c.moveTo(qx + 1 + i * 3, qy - 15);
            c.bezierCurveTo(qx + 12 + i * 4, qy - 50, qx - 10 + sw, qy - 78, qx - 34 + sw * 1.6 - i * 6, qy - 60 + i * 6); c.stroke();
          }
          break;
        }
      }
    }
    basket(c, i) {
      const p = this.P.pole; const ex = i ? p.x2 : p.x1, ey = p.y + p.sag;
      const th = this.th[i], l = 40, bx = ex + Math.sin(th) * l, by = ey + Math.cos(th) * l;
      c.lineWidth = 1.1; c.beginPath(); c.moveTo(ex, ey); c.lineTo(bx - 11, by); c.moveTo(ex, ey); c.lineTo(bx + 11, by); c.stroke();
      c.save(); c.translate(bx, by); c.rotate(-th * 0.6);
      c.beginPath(); c.moveTo(-13, 0); c.lineTo(13, 0); c.lineTo(10, 16); c.quadraticCurveTo(0, 19, -10, 16); c.closePath(); c.fill();
      c.beginPath(); c.arc(-5, -1, 5, Math.PI, TAU); c.arc(3, -1, 6, Math.PI, TAU); c.fill();
      c.restore();
    }
    // 有颜色的部分
    color(c) {
      const P = this.P, lk = this.look;
      if (P.umb) {
        const U = P.umb;
        c.save(); c.translate(U.tx, U.ty); c.rotate(U.tilt);
        const R = U.R;
        const gr = c.createRadialGradient(0, 8, 4, 0, 10, R);
        gr.addColorStop(0, U.col[0]); gr.addColorStop(1, U.col[1]);
        c.fillStyle = gr; c.globalAlpha = 0.96;
        c.beginPath(); c.moveTo(-R, 15); c.quadraticCurveTo(-R * 0.55, -6, 0, -7); c.quadraticCurveTo(R * 0.55, -6, R, 15);
        for (let i = 7; i >= 0; i--) { const x0 = -R + (2 * R * i) / 8; c.quadraticCurveTo(x0 + R / 8, 11, x0, 15); }
        c.fill(); c.globalAlpha = 1;
        c.strokeStyle = "rgba(255,230,210,0.4)"; c.lineWidth = 0.8;
        for (let i = 1; i < 8; i++) { const x0 = -R + (2 * R * i) / 8; c.beginPath(); c.moveTo(0, -6); c.lineTo(x0, 14); c.stroke(); }
        c.restore();
      }
      if (P.fan) {
        const A = P.arms[0];
        if (P.fan.kind === "round") {
          const g = c.createRadialGradient(A.hx + 3, A.hy - 16, 1, A.hx + 3, A.hy - 16, 9);
          g.addColorStop(0, "#e0574a"); g.addColorStop(1, "#8f2620"); c.fillStyle = g;
          c.beginPath(); c.arc(A.hx + 3, A.hy - 16, 8.5, 0, TAU); c.fill();
          c.strokeStyle = "#d8b65a"; c.lineWidth = 0.8; c.stroke();
        } else {
          c.save(); c.translate(A.hx, A.hy); c.rotate(P.fan.ang);
          c.fillStyle = "#d9b45a"; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 17, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9); c.closePath(); c.fill();
          c.strokeStyle = "rgba(90,60,20,0.6)"; c.lineWidth = 0.6;
          for (let i = -4; i <= 4; i++) { const an = -Math.PI / 2 + i * 0.22; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(an) * 17, Math.sin(an) * 17); c.stroke(); }
          c.restore();
        }
      }
      if (P.melon) {
        const [x, y] = P.melon; const g = c.createRadialGradient(x - 3, y - 3, 1, x, y, 12);
        g.addColorStop(0, "#7fa65a"); g.addColorStop(1, "#2f5a2c"); c.fillStyle = g;
        c.beginPath(); c.ellipse(x, y, 12, 9.5, 0.1, 0, TAU); c.fill();
        c.strokeStyle = "rgba(20,50,20,0.7)"; c.lineWidth = 1.2;
        for (let i = -2; i <= 2; i++) { c.beginPath(); c.ellipse(x + i * 3.6, y, 1.5, 9, 0, 0, TAU); c.stroke(); }
      }
      if (P.bricks) {
        const [x, y] = P.bricks;
        for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? "#8e4f35" : "#a8603f"; c.fillRect(x - 11 + (i % 2) * 2, y - i * 6, 22, 5.5); }
      }
      if (P.abacus) {
        const [x, y] = P.abacus; c.fillStyle = "#2a1a12"; c.fillRect(x - 14, y - 7, 28, 14);
        c.fillStyle = "#e2c060";
        for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x - 10 + i * 4, y - 3 + r * 6 + Math.sin(this.t * 4 + i) * 0.6, 1.4, 0, TAU); c.fill(); }
      }
      if (P.kite) {
        const K = P.kite; c.save(); c.translate(K.x, K.y); c.rotate(K.a);
        c.fillStyle = "#c0392b"; c.beginPath(); c.moveTo(0, -13); c.lineTo(10, 0); c.lineTo(0, 15); c.lineTo(-10, 0); c.closePath(); c.fill();
        c.fillStyle = "#e2b84c"; c.beginPath(); c.moveTo(0, -13); c.lineTo(10, 0); c.lineTo(0, 0); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(0, 15); c.lineTo(-10, 0); c.lineTo(0, 0); c.closePath(); c.fill();
        c.strokeStyle = "#c0392b"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 15);
        for (let i = 1; i <= 4; i++) c.lineTo(Math.sin(this.t * 4 + i) * 3, 15 + i * 6); c.stroke();
        c.restore();
      }
      if (lk.hat === "flower") { const [qx, qy] = P.head; c.fillStyle = "#e98aa2"; for (let i = 0; i < 5; i++) { const an = (i / 5) * TAU; c.beginPath(); c.arc(qx - 9 + Math.cos(an) * 2.6, qy - 13 + Math.sin(an) * 2.6, 2, 0, TAU); c.fill(); } c.fillStyle = "#f6d36b"; c.beginPath(); c.arc(qx - 9, qy - 13, 1.4, 0, TAU); c.fill(); }
      if (lk.boss) { // 心魔的眼光
        const [qx, qy] = P.head;
        const g = c.createRadialGradient(qx + 5, qy - 1, 0, qx + 5, qy - 1, 6);
        g.addColorStop(0, "rgba(255,214,120,0.95)"); g.addColorStop(1, "rgba(255,180,80,0)");
        c.fillStyle = g; c.beginPath(); c.arc(qx + 5, qy - 1, 6, 0, TAU); c.fill();
        c.fillStyle = "#fff1c4"; c.beginPath(); c.ellipse(qx + 5, qy - 1, 1.6, 1, 0, 0, TAU); c.fill();
      }
    }
    stepWisps(dt) {
      if (Math.random() < dt * 14) this.wisps.push({ x: (Math.random() - 0.5) * 40, y: -10 - Math.random() * 100, r: 6 + Math.random() * 10, t: 0, life: 1.6 + Math.random() });
      this.wisps.forEach((w) => { w.t += dt; w.y -= dt * 18; w.x += Math.sin(w.t * 2 + w.r) * dt * 8; });
      this.wisps = this.wisps.filter((w) => w.t < w.life);
    }
    render(scale) {
      const s = this.s, bw = 230, bh = 300, gy = 26;
      const pw = Math.ceil(bw * s * scale), phh = Math.ceil(bh * s * scale);
      if (this.cv.width !== pw || this.cv.height !== phh) { this.cv.width = pw; this.cv.height = phh; }
      const c = this.c;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, pw, phh);
      const fs = this.faceS;
      const base = (ox, oy) => c.setTransform(scale * s * fs, 0, 0, scale * s, ((bw * s) / 2 + ox) * scale, (bh * s - gy * s + oy) * scale);
      const ink = mix(env.ink, env.fog, this.fogMix);
      const far = mix(ink, env.fog, 0.1 + this.fogMix * 0.2);
      const inkS = rgb(ink), farS = rgb(far);
      c.globalCompositeOperation = "source-over";
      if (this.rim && env.rimA > 0.02) {
        base(0, 0); this.shape(c, rgb(env.rim, env.rimA), rgb(env.rim, env.rimA));
        c.globalCompositeOperation = "destination-out";
        base(-env.lx * 1.7, -env.ly * 1.7); this.shape(c, "#000", "#000");
        c.globalCompositeOperation = "destination-over";
        base(0, 0); this.shape(c, inkS, farS);
      } else { base(0, 0); this.shape(c, inkS, farS); }
      c.globalCompositeOperation = "source-over";
      base(0, 0); this.color(c);
      this.bw = bw * s; this.bh = bh * s; this.gy = gy * s;
    }
    emote(kind) { this.emo = { kind, t: 0 }; }
    draw(g) {
      if (this.dead) return;
      if (this.wisps.length) {
        const sp = SPR.wisp;
        for (const w of this.wisps) {
          const a = Math.sin((Math.PI * w.t) / w.life) * 0.5, r = w.r * (1 + w.t * 0.6) * this.s;
          g.globalAlpha = a; g.drawImage(sp, this.x + w.x * this.s - r, this.y + w.y * this.s - r, r * 2, r * 2);
        }
        g.globalAlpha = 1;
      }
      this.render(k);
      const x0 = this.x - this.bw / 2, y0 = this.y - this.bh + this.gy;
      const sa = (env.shadowA + 0.12) * (1 - this.fogMix);
      if (this.layer !== "shop" && sa > 0.01) {
        // 接触阴影：脚下一团实影 + 顺光方向拖出的长影
        const r = 30 * this.s;
        g.globalAlpha = Math.min(1, sa * 1.6);
        g.drawImage(SPR.shadow, this.x - r * 0.8, this.y - r * 0.13, r * 1.6, r * 0.26);
        const len = env.shadowA * 3.2 * (1 - this.fogMix);
        if (len > 0.05) {
          const sx = this.x - env.lx * 26 * this.s * (1 + len);
          g.globalAlpha = Math.min(1, len * 0.7);
          g.drawImage(SPR.shadow, Math.min(sx, this.x) - r * 0.6, this.y - r * 0.12, Math.abs(sx - this.x) + r * 1.2, r * 0.24);
        }
        g.globalAlpha = 1;
      }
      if (env.wet > 0.05 && this.layer !== "shop") {
        g.save(); g.globalAlpha = 0.22 * env.wet * (1 - this.fogMix);
        g.translate(0, this.y * 2 + 2); g.scale(1, -1);
        g.drawImage(this.cv, x0, y0, this.bw, this.bh); g.restore();
      }
      g.drawImage(this.cv, x0, y0, this.bw, this.bh);
      if (this.emo) this.drawEmote(g);
    }
    // 小表情：墨笔点几下（喜 / 怒 / 惊 / 数钱）
    drawEmote(g) {
      const e = this.emo; e.t += dtG;
      const life = 1.5; if (e.t > life) { this.emo = null; return; }
      const P = this.P, s = this.s;
      const hx = this.x + P.head[0] * s * this.faceS, hy = this.y + P.head[1] * s - 26 * s;
      const pop = Math.min(1, e.t / 0.15), fade = e.t > life - 0.35 ? (life - e.t) / 0.35 : 1;
      const up = -6 * ease(Math.min(1, e.t / 0.5));
      g.save(); g.translate(hx + 10 * this.faceS * s, hy + up); g.scale(s * (0.6 + 0.4 * pop), s * (0.6 + 0.4 * pop));
      g.globalAlpha = fade; g.lineCap = "round"; g.lineJoin = "round";
      if (e.kind === "happy") {
        g.strokeStyle = "#e9b949"; g.lineWidth = 2.6;
        for (let i = 0; i < 5; i++) { const an = -Math.PI / 2 + (i - 2) * 0.5, r0 = 7, r1 = 15 + (i % 2) * 4;
          g.beginPath(); g.moveTo(Math.cos(an) * r0, Math.sin(an) * r0); g.lineTo(Math.cos(an) * r1, Math.sin(an) * r1); g.stroke(); }
        g.fillStyle = "#b83a2e"; g.beginPath(); g.arc(0, -2, 3.2, 0, TAU); g.fill();
      } else if (e.kind === "angry") {
        const j = Math.sin(e.t * 40) * 1.2;
        g.strokeStyle = "#b83a2e"; g.lineWidth = 2.8;
        for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2 + 0.785); g.beginPath(); g.moveTo(3 + j, 0); g.quadraticCurveTo(7, -3, 10 + j, 0); g.stroke(); g.restore(); }
        g.strokeStyle = "rgba(25,20,28,0.85)"; g.lineWidth = 1.6; g.beginPath();
        for (let i = 0; i <= 10; i++) { const x = -14 + i * 2.8, y = -16 + (i % 2 ? -3 : 3); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      } else if (e.kind === "shock") {
        g.fillStyle = "rgba(25,20,28,0.9)";
        for (let i = 0; i < 2; i++) { const x = i * 9 - 4; g.beginPath(); g.moveTo(x - 2.6, -22); g.lineTo(x + 2.6, -22); g.lineTo(x + 0.9, -6); g.lineTo(x - 0.9, -6); g.fill();
          g.beginPath(); g.arc(x, -1, 1.9, 0, TAU); g.fill(); }
      } else if (e.kind === "coin") {
        g.fillStyle = "#e0bf5e"; g.strokeStyle = "#8a6a22"; g.lineWidth = 1;
        for (let i = 0; i < 3; i++) { const yy = -4 - i * 7 - Math.max(0, Math.sin(e.t * 9 - i)) * 3; g.beginPath(); g.ellipse(0, yy, 6, 2.6, 0, 0, TAU); g.fill(); g.stroke(); }
      }
      g.restore();
    }
  }

  // ================= 预渲染贴图（只画一次，按环境色染色复用） =================
  const mkCanvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  function radialSprite(size, stops) {
    const c = mkCanvas(size, size), g = c.getContext("2d"), r = size / 2;
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    return c;
  }
  const SPR = {
    blob: radialSprite(64, [[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]),
    shadow: radialSprite(64, [[0, "rgba(16,12,18,0.85)"], [0.55, "rgba(16,12,18,0.4)"], [1, "rgba(16,12,18,0)"]]),
    glow: radialSprite(128, [[0, "rgba(255,170,90,1)"], [0.35, "rgba(255,150,70,0.45)"], [1, "rgba(255,140,60,0)"]]),
    coinGlow: radialSprite(48, [[0, "rgba(255,220,130,0.45)"], [1, "rgba(255,220,130,0)"]]),
    fly: radialSprite(32, [[0, "rgba(255,250,200,1)"], [0.25, "rgba(220,240,140,0.6)"], [1, "rgba(200,230,120,0)"]]),
    wisp: radialSprite(48, [[0, "rgba(70,40,90,0.45)"], [1, "rgba(70,40,90,0)"]]),
  };
  // 雾带：可横向无缝平铺的柔光团
  SPR.mist = (() => {
    const w = 512, h = 96, c = mkCanvas(w, h), g = c.getContext("2d"), r = mulberry(4242);
    for (let i = 0; i < 46; i++) {
      const x = r() * w, y = h * (0.35 + r() * 0.3), rr = 18 + r() * 46, a = 0.12 + r() * 0.22;
      for (const ox of [-w, 0, w]) {
        const gr = g.createRadialGradient(x + ox, y, 0, x + ox, y, rr);
        gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, "rgba(255,255,255,0)");
        g.save(); g.translate(0, y); g.scale(1, 0.45); g.translate(0, -y); g.fillStyle = gr; g.fillRect(x + ox - rr, y - rr, rr * 2, rr * 2); g.restore();
      }
    }
    return c;
  })();
  // 远处雨幕：细密斜线，平铺滚动，便宜地加厚雨势
  SPR.rain = (() => {
    const w = 128, h = 256, c = mkCanvas(w, h), g = c.getContext("2d"), r = mulberry(77);
    g.strokeStyle = "rgba(230,238,245,0.55)"; g.lineWidth = 0.7; g.lineCap = "round";
    for (let i = 0; i < 90; i++) {
      const x = r() * w, y = r() * h, l = 10 + r() * 18;
      for (const oy of [-h, 0, h]) { g.beginPath(); g.moveTo(x, y + oy); g.lineTo(x - l * 0.16, y + oy - l); g.stroke(); }
    }
    return c;
  })();
  // 前景：墨竹（压在画面左下，行人从它后面走过）
  const FG = { x0: -40, y0: G - 230, w: 150, h: 560, sc: 3 };
  SPR.bamboo = (() => {
    const c = mkCanvas(FG.w * FG.sc, FG.h * FG.sc), g = c.getContext("2d"), r = mulberry(1234);
    g.scale(FG.sc, FG.sc); g.translate(-FG.x0, -FG.y0);
    g.fillStyle = g.strokeStyle = "#000"; g.lineCap = "round";
    const leaf = (x, y, an, len, wd) => {
      g.save(); g.translate(x, y); g.rotate(an);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.35, -wd, len, 0); g.quadraticCurveTo(len * 0.4, wd * 0.55, 0, 0); g.fill();
      g.restore();
    };
    const stalks = [[-14, 7, -0.05, G - 210], [12, 5.5, 0.06, G - 150], [36, 4.2, 0.12, G - 80], [-30, 6, -0.02, G - 250]];
    stalks.forEach(([bx, wd, lean, topY], si) => {
      const bottom = FG.y0 + FG.h, segs = 7;
      let x = bx, y = bottom;
      const segH = (bottom - topY) / segs;
      for (let i = 0; i < segs; i++) {
        const nx = x + lean * segH, ny = y - segH;
        g.lineWidth = wd * (1 - i * 0.06); g.beginPath(); g.moveTo(x, y - 1.5); g.lineTo(nx, ny + 1.5); g.stroke();
        g.lineWidth = wd * 1.25; g.beginPath(); g.moveTo(nx - wd * 0.7, ny); g.lineTo(nx + wd * 0.7, ny); g.stroke();
        if (i >= 2 && r() < 0.8) {
          const side = r() < 0.5 ? -1 : 1, bl = 18 + r() * 26;
          g.lineWidth = 1.2; g.beginPath(); g.moveTo(nx, ny); const ex = nx + side * bl, ey = ny - bl * 0.45; g.quadraticCurveTo(nx + side * bl * 0.5, ny - bl * 0.35, ex, ey); g.stroke();
          const n = 3 + Math.floor(r() * 3);
          for (let j = 0; j < n; j++) leaf(ex, ey, (side > 0 ? 0.35 : Math.PI - 0.35) + (j - n / 2) * 0.42 + (r() - 0.5) * 0.3, 22 + r() * 16, 3.6 + r() * 1.6);
        }
        x = nx; y = ny;
      }
      for (let j = 0; j < 5; j++) leaf(x, y, -Math.PI / 2 + (j - 2) * 0.55 + (r() - 0.5) * 0.2 + (si % 2 ? 0.4 : -0.3), 24 + r() * 14, 3.8);
    });
    // 脚下几丛草和一块石头
    for (let i = 0; i < 9; i++) leaf(-30 + i * 11, FG.y0 + FG.h - 260 + (i % 3) * 6, -Math.PI / 2 + (r() - 0.5) * 1.3, 26 + r() * 20, 2.6);
    return c;
  })();
  // 墨点飞溅（大额理赔时）
  function makeSplat(seed) {
    const S = 256, c = mkCanvas(S, S), g = c.getContext("2d"), r = mulberry(seed), m = S / 2;
    g.fillStyle = g.strokeStyle = "#000"; g.lineCap = "round";
    // 主墨团：不规则的一摊
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const an = (i / 40) * TAU, rr = 34 + noise(i * 0.7 + seed) * 22 + (r() < 0.15 ? r() * 18 : 0);
      const x = m + Math.cos(an) * rr, y = m + Math.sin(an) * rr * 0.85;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath(); g.fill();
    // 甩出去的几道墨（偏一个方向）
    const dir = r() * TAU;
    for (let i = 0; i < 7; i++) {
      const an = dir + (r() - 0.5) * 1.6, d0 = 30, d1 = 60 + r() * 55;
      const steps = 8;
      for (let k = 0; k < steps; k++) {
        const u = k / steps, d = lerp(d0, d1, u), w = lerp(9 + r() * 4, 1.5, u);
        g.beginPath(); g.arc(m + Math.cos(an) * d, m + Math.sin(an) * d, w / 2, 0, TAU); g.fill();
      }
      g.beginPath(); g.arc(m + Math.cos(an) * (d1 + 8 + r() * 12), m + Math.sin(an) * (d1 + 8 + r() * 12), 2 + r() * 4, 0, TAU); g.fill();
    }
    // 四散的小墨点
    for (let i = 0; i < 34; i++) {
      const an = r() * TAU, d = 50 + Math.pow(r(), 0.7) * 72;
      g.beginPath(); g.arc(m + Math.cos(an) * d, m + Math.sin(an) * d, 0.8 + Math.pow(r(), 2) * 5, 0, TAU); g.fill();
    }
    return c;
  }
  SPR.splats = [makeSplat(11), makeSplat(29)];
  // 按颜色染色（颜色变化不大就复用）
  function tinted(mask, col) {
    let e = mask._tint;
    if (!e) { const cv2 = mkCanvas(mask.width, mask.height); e = mask._tint = { cv: cv2, c: cv2.getContext("2d"), col: [-99, 0, 0] }; }
    if (Math.abs(e.col[0] - col[0]) + Math.abs(e.col[1] - col[1]) + Math.abs(e.col[2] - col[2]) > 4) {
      const c = e.c; c.globalCompositeOperation = "copy"; c.drawImage(mask, 0, 0);
      c.globalCompositeOperation = "source-in"; c.fillStyle = rgb(col); c.fillRect(0, 0, mask.width, mask.height);
      c.globalCompositeOperation = "source-over"; e.col[0] = col[0]; e.col[1] = col[1]; e.col[2] = col[2];
    }
    return e.cv;
  }
  // 渐变缓存：环境色不变就不重建
  const gcache = {};
  function cached(key, ver, build) { const e = gcache[key]; if (e && e.v === ver) return e.g; const gr = build(); gcache[key] = { v: ver, g: gr }; return gr; }

  // ================= 场景元素 =================
  const MOUNT = [
    { base: 312, amp: 132, f: 0.0065, seed: 3.1, par: 0.95 },
    { base: 340, amp: 92, f: 0.0095, seed: 9.7, par: 0.85 },
    { base: 366, amp: 62, f: 0.014, seed: 21.3, par: 0.72 },
    { base: 392, amp: 40, f: 0.02, seed: 40.9, par: 0.6 },
  ];
  // 山形只算一次，存成 Path2D，摇镜头时整体平移
  MOUNT.forEach((m) => {
    const fill = new Path2D(), ridgeLine = new Path2D();
    fill.moveTo(-60, WORLD_H + 400);
    for (let x = -60; x <= W + 60; x += 3) {
      const y = m.base - m.amp * ridge(x * m.f + m.seed);
      fill.lineTo(x, y); x === -60 ? ridgeLine.moveTo(x, y + 0.6) : ridgeLine.lineTo(x, y + 0.6);
    }
    fill.lineTo(W + 60, WORLD_H + 400); fill.closePath();
    m.fill = fill; m.line = ridgeLine; m.pagodaY = m.base - m.amp * ridge(150 * m.f + m.seed);
  });
  const clouds = Array.from({ length: 7 }, (_, i) => {
    const r = mulberry(100 + i);
    return { x: r() * 520 - 60, y: -20 + r() * 200, w: 70 + r() * 90, sp: 3 + r() * 5,
      puffs: Array.from({ length: 6 }, () => [r() * 2 - 1, r() * 0.6 - 0.3, 0.35 + r() * 0.45]) };
  });
  const stars = Array.from({ length: 90 }, (_, i) => { const r = mulberry(300 + i); return [r() * W, -260 + r() * 520, r() * 1.1 + 0.3, r() * TAU]; });
  const willow = Array.from({ length: 16 }, (_, i) => {
    const r = mulberry(500 + i);
    return { x: -12 + r() * 120, y: -6 + r() * 20, len: 50 + r() * 120, ph: r() * TAU, w: 0.8 + r() * 0.6, a: 0.45 + r() * 0.5 };
  });
  const willowPts = new Float32Array(30);
  const birds = Array.from({ length: 5 }, (_, i) => ({ dx: i * 14 + (i % 2) * 6, dy: (i % 3) * 7 - i * 1.5, ph: i * 1.3 }));
  const motes = Array.from({ length: 34 }, (_, i) => { const r = mulberry(900 + i); return { x: r() * 260, y: 120 + r() * 300, p: r() * TAU, s: 0.6 + r() * 1.3 }; });
  const flies = Array.from({ length: 22 }, (_, i) => { const r = mulberry(1500 + i); return { x: r() * 250, y: 370 + r() * 110, p: r() * TAU, s: 0.6 + r() * 0.8 }; });
  const drops = Array.from({ length: 320 }, () => ({ x: 0, y: 0, z: 0, landY: 0 }));
  drops.forEach((d) => resetDrop(d, true));
  const SPL_N = 90, splashes = Array.from({ length: SPL_N }, () => ({ x: 0, y: 0, t: 9, z: 0 }));
  let splI = 0;
  function resetDrop(d, init) {
    const z = 0.25 + Math.random() * 0.75;
    d.x = Math.random() * (W + 120) - 60; d.y = init ? -dy + Math.random() * H : -dy - 20 - Math.random() * 80; d.z = z;
    d.landY = z < 0.55 ? 420 + (z - 0.25) * 60 : 430 + (z - 0.55) * 300;
  }
  let T = 0, flash = 0, wind = 0, dtG = 0, camX = 0, shakeA = 0, shX = 0, shY = 0;
  const bolt = new Float32Array(26); let boltT = 0;
  const splats = [];

  function drawSky(g) {
    const top = -dy - 2;
    g.fillStyle = cached("sky", envVer * 4096 + Math.round(top), () => {
      const gr = g.createLinearGradient(0, Math.min(0, top), 0, 400);
      gr.addColorStop(0, rgb(mix(env.skyTop, [0, 0, 0], 0.12))); gr.addColorStop(0.35, rgb(env.skyTop)); gr.addColorStop(1, rgb(env.skyBot));
      return gr;
    });
    g.fillRect(0, top, W, H + 4);
    if (env.stars > 0.02) {
      g.fillStyle = "rgb(240,240,255)";
      for (const [x, y, r, p] of stars) { g.globalAlpha = env.stars * (0.35 + 0.35 * Math.sin(T * 1.3 + p)); g.fillRect(x - r, y - r, r * 2, r * 2); }
      g.globalAlpha = 1;
    }
    const sx = env.sunX + camX, sy = env.sunY;
    if (env.sunA > 0.01) {
      g.fillStyle = cached("sun", envVer, () => {
        const r = g.createRadialGradient(0, 0, 0, 0, 0, 230);
        r.addColorStop(0, rgb(env.sun, 0.55 * env.sunA)); r.addColorStop(0.25, rgb(env.sun, 0.18 * env.sunA)); r.addColorStop(1, rgb(env.sun, 0));
        return r;
      });
      g.save(); g.translate(sx, sy); g.fillRect(-230, -230, 460, 460); g.restore();
      g.fillStyle = rgb(env.sun, env.sunA); g.beginPath(); g.arc(sx, sy, 17 - env.stars * 5, 0, TAU); g.fill();
    }
    const cl = tinted(SPR.blob, env.cloud);
    g.globalAlpha = 0.32 * env.cloudA;
    for (const c of clouds) {
      c.x += c.sp * (1 + env.rain) * dtG; if (c.x - c.w > W + 40) c.x = -c.w - 40;
      for (const [px, py, pr] of c.puffs) {
        const cx = c.x + px * c.w + camX * 0.9, cy = c.y + py * c.w * 0.5, rr = pr * c.w * (1 + env.rain * 0.4);
        g.drawImage(cl, cx - rr, cy - rr, rr * 2, rr * 2);
      }
    }
    g.globalAlpha = 1;
  }
  function mistBand(g, y, h, speed, alpha, par) {
    if (alpha < 0.01) return;
    const tex = tinted(SPR.mist, env.fog), w = 560;
    let x = -((T * speed) % w) + camX * par - w;
    g.globalAlpha = Math.min(1, alpha);
    for (; x < W + 10; x += w) g.drawImage(tex, x, y - h / 2, w, h);
    g.globalAlpha = 1;
  }
  function drawMountains(g) {
    MOUNT.forEach((m, i) => {
      const col = [env.m0, env.m1, env.m2, env.m3][i];
      const top = m.base - m.amp, off = camX * m.par;
      g.save(); g.translate(off, 0);
      g.fillStyle = cached("m" + i, envVer, () => {
        const gr = g.createLinearGradient(0, top, 0, m.base + 34);
        gr.addColorStop(0, rgb(col)); gr.addColorStop(0.55, rgb(mix(col, env.fog, 0.45))); gr.addColorStop(1, rgb(env.fog));
        return gr;
      });
      g.fill(m.fill);
      g.strokeStyle = rgb(mix(col, [20, 20, 28], 0.35), 0.35); g.lineWidth = 1.1; g.stroke(m.line);
      if (i === 1) drawPagoda(g, 150, m.pagodaY, col);
      g.restore();
      if (i < 3) mistBand(g, m.base + 6, 60 + i * 10, 5 + i * 3, env.mist * (0.9 - i * 0.15), m.par);
    });
  }
  function drawPagoda(g, x, y, col) {
    g.fillStyle = rgb(mix(col, env.fog, 0.1), 0.9);
    let w = 14, yy = y + 4;
    for (let i = 0; i < 5; i++) {
      g.beginPath(); g.moveTo(x - w, yy); g.quadraticCurveTo(x, yy - 3, x + w, yy); g.lineTo(x + w * 0.6, yy - 3.5); g.lineTo(x - w * 0.6, yy - 3.5); g.fill();
      g.fillRect(x - w * 0.42, yy - 9, w * 0.84, 6);
      yy -= 9; w *= 0.85;
    }
    g.fillRect(x - 0.7, yy - 7, 1.4, 8);
  }
  function house(g, x, y, w, h, fogT, lit) {
    const wall = mix(env.wall, env.fog, fogT), roof = mix(env.roof, env.fog, fogT);
    g.fillStyle = rgb(wall); g.fillRect(x, y - h, w, h);
    const step = (sx, dir) => {
      for (let i = 0; i < 3; i++) {
        const yy = y - h - 4 - i * 6, xx = sx + dir * i * 6;
        g.fillStyle = rgb(wall); g.fillRect(dir > 0 ? xx : xx - 7, yy, 7, 6 + i * 6 + 4);
        g.fillStyle = rgb(roof); g.fillRect(dir > 0 ? xx - 1 : xx - 8, yy - 2, 9, 2.6);
      }
    };
    step(x, 1); step(x + w, -1);
    g.fillStyle = rgb(roof);
    g.beginPath(); g.moveTo(x + 10, y - h - 2); g.lineTo(x + w - 10, y - h - 2); g.lineTo(x + w - 16, y - h - 9); g.lineTo(x + 16, y - h - 9); g.fill();
    g.fillRect(x + 3, y - h * 0.55, w - 6, 2);
    const nwin = Math.max(1, Math.floor(w / 22));
    for (let i = 0; i < nwin; i++) {
      const wx = x + (w / (nwin + 1)) * (i + 1) - 3;
      g.fillStyle = lit > 0.05 ? rgb(mix(roof, [255, 190, 110], lit * 0.85)) : rgb(roof, 0.8);
      g.fillRect(wx, y - h * 0.4, 6, 7);
      if (lit > 0.3) { g.globalCompositeOperation = "lighter"; g.globalAlpha = (lit - 0.3) * 0.5; g.drawImage(SPR.glow, wx - 9, y - h * 0.4 - 9, 24, 24); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
    }
    g.fillStyle = rgb(roof, 0.85); g.fillRect(x + w / 2 - 4, y - 12, 8, 12);
  }
  function drawVillage(g) {
    g.fillStyle = cached("field", envVer, () => {
      const gr = g.createLinearGradient(0, 380, 0, 425);
      gr.addColorStop(0, rgb(mix(env.field, env.fog, 0.5))); gr.addColorStop(1, rgb(env.field));
      return gr;
    });
    g.fillRect(0, 384, W, 44);
    const off = camX * 0.45, lit = clamp(env.lamp - 0.2, 0, 1);
    house(g, 10 + off, 404, 58, 34, 0.55, lit);
    house(g, 196 + off, 402, 50, 30, 0.6, lit * 0.6);
    mistBand(g, 400, 46, 9, env.mist * 0.55, 0.45);
    house(g, 60 + off, 414, 66, 44, 0.4, lit);
    house(g, 138 + off, 416, 52, 38, 0.38, lit * 0.8);
  }
  const ROWS = [430, 441, 455, 473, 497, 528, 568, 622, 692, 782, 900, 1050];
  const PUDDLES = [[60, 492, 34], [170, 516, 46], [300, 500, 30], [110, 590, 70], [320, 640, 80]];
  function drawStreet(g) {
    const bottom = H - dy + 12;
    g.fillStyle = cached("street", envVer * 4096 + Math.round(bottom), () => {
      const gr = g.createLinearGradient(0, 422, 0, bottom);
      gr.addColorStop(0, rgb(mix(env.ground, env.fog, 0.3))); gr.addColorStop(Math.min(1, 120 / (bottom - 422)), rgb(env.ground2));
      gr.addColorStop(1, rgb(mix(env.ground2, [10, 8, 12], 0.55)));
      return gr;
    });
    g.fillRect(0, 422, W, bottom - 422);
    g.strokeStyle = rgb(mix(env.ground2, [20, 20, 25], 0.35), 0.35); g.lineWidth = 0.8;
    g.beginPath();
    for (let i = 0; i < ROWS.length; i++) {
      const y = ROWS[i]; if (y > bottom) break;
      g.moveTo(0, y); g.lineTo(W, y);
      if (i < ROWS.length - 1) {
        const hgt = ROWS[i + 1] - y, wseg = hgt * 3.4;
        for (let x = (i % 2) * wseg * 0.5; x < W + hgt; x += wseg) { g.moveTo(x, y); g.lineTo(x - hgt * 0.3, y + hgt); }
      }
    }
    g.stroke();
    if (env.wet > 0.02) {
      g.fillStyle = cached("wet", envVer, () => {
        const sh = g.createLinearGradient(0, 430, 0, 700);
        sh.addColorStop(0, rgb(env.skyBot, 0.35 * env.wet)); sh.addColorStop(1, rgb(env.skyBot, 0.05 * env.wet));
        return sh;
      });
      g.fillRect(0, 430, W, bottom - 430);
      const pc = tinted(SPR.blob, env.skyTop);
      g.globalAlpha = 0.5 * env.wet;
      for (const [x, y, r] of PUDDLES) g.drawImage(pc, x - r, y - r * 0.22, r * 2, r * 0.44);
      g.globalAlpha = 1;
      // 湿地上店里暖光的倒影
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 0.28 * env.wet * env.lamp;
      g.drawImage(SPR.glow, 262, 440, 150, 240);
      g.globalAlpha = 0.18 * env.wet * env.lamp;
      for (let i = 0; i < 6; i++) g.drawImage(SPR.glow, 280 + i * 22 + Math.sin(T * 2 + i) * 2, 450, 10, 150 + (i % 3) * 30);
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    }
  }
  // 店面（后半：墙、室内；前半：柜台）
  const lanterns = [{ x: 262, y: 218, ph: 0 }, { x: 392, y: 218, ph: 1.7 }];
  function drawShopBack(g) {
    const wall = mix(env.wall, env.fog, 0.04), dark = mix([40, 30, 28], env.fog, 0.05), roof = mix(env.roof, [0, 0, 0], 0.2);
    g.fillStyle = rgb(wall); g.fillRect(250, 118, 160, 100);
    g.fillStyle = "rgba(0,0,0,0.06)"; g.fillRect(330, 118, 80, 100);
    for (let i = 0; i < 3; i++) {
      const xx = 250 + i * 12, yy = 118 - (i + 1) * 13;
      g.fillStyle = rgb(wall); g.fillRect(xx, yy, 13, 118 - yy);
      g.fillStyle = rgb(roof); g.beginPath(); g.moveTo(xx - 4, yy + 1); g.lineTo(xx + 15, yy + 1); g.lineTo(xx + 13, yy - 4); g.lineTo(xx - 1, yy - 4); g.fill();
    }
    g.fillStyle = rgb(wall); g.fillRect(286, 70, 124, 50);
    g.fillStyle = rgb(roof); g.beginPath(); g.moveTo(282, 72); g.lineTo(410, 72); g.lineTo(410, 66); g.lineTo(286, 66); g.fill();
    g.fillStyle = "rgba(60,60,60,0.07)";
    for (let i = 0; i < 9; i++) g.fillRect(292 + i * 13 + (i % 3) * 3, 76, 2 + (i % 2), 40 + ((i * 13) % 50));
    g.fillStyle = rgb(dark); g.fillRect(266, 236, 146, 204);
    const lampA = 0.25 + env.lamp * 0.75;
    g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.75 * lampA;
    g.drawImage(SPR.glow, 335 - 150, 330 - 150, 300, 300);
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    g.fillStyle = "rgba(28,18,16,0.85)";
    g.fillRect(280, 276, 126, 3); g.fillRect(280, 314, 126, 3);
    g.beginPath();
    for (const [x, y, w, h] of SHELF) { g.moveTo(x + w, y + h / 2); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, TAU); }
    g.fill();
  }
  const SHELF = [[290, 262, 10, 14], [306, 266, 14, 10], [330, 258, 8, 18], [350, 264, 22, 12], [384, 260, 10, 16],
    [292, 300, 18, 14], [322, 296, 10, 18], [344, 302, 16, 12], [372, 298, 12, 16]];
  let coinCount = 8, coinShown = 8, sealFlash = 0;
  const SIGN_FONT = '600 14px "Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC",serif';
  function drawShopFront(g) {
    const roof = mix(env.roof, [0, 0, 0], 0.2), lampA = 0.25 + env.lamp * 0.75;
    g.fillStyle = rgb(mix([58, 36, 28], env.fog, 0.03)); g.fillRect(258, 222, 10, 218); g.fillRect(404, 222, 8, 218);
    g.fillStyle = rgb(roof);
    g.beginPath(); g.moveTo(236, 226); g.quadraticCurveTo(246, 222, 254, 210); g.lineTo(410, 206); g.lineTo(410, 226); g.closePath(); g.fill();
    g.strokeStyle = rgb(mix(roof, [255, 255, 255], 0.12)); g.lineWidth = 1;
    g.beginPath(); for (let x = 258; x < 410; x += 7) { g.moveTo(x, 210); g.lineTo(x, 224); } g.stroke();
    // 檐口受光
    g.fillStyle = rgb(env.rim, 0.25 * env.rimA); g.fillRect(250, 206, 160, 1.2);
    g.fillStyle = rgb(mix(roof, [0, 0, 0], 0.3)); g.fillRect(250, 224, 160, 4);
    g.fillStyle = "#17151b"; g.fillRect(286, 236, 104, 26);
    g.strokeStyle = "#b8963e"; g.lineWidth = 1.2; g.strokeRect(289, 239, 98, 20);
    g.fillStyle = cached("signTxt", 0, () => { const tg = g.createLinearGradient(0, 240, 0, 258); tg.addColorStop(0, "#f2d98c"); tg.addColorStop(1, "#b88a34"); return tg; });
    g.font = SIGN_FONT; g.textBaseline = "middle"; g.textAlign = "center";
    for (let i = 0; i < 5; i++) g.fillText("晴雨保险行"[i], 304 + i * 17, 249.5);
    // 柜台
    g.fillStyle = cached("counter", envVer, () => { const cg = g.createLinearGradient(0, 380, 0, 440); cg.addColorStop(0, rgb(mix([120, 74, 48], env.fog, 0.03))); cg.addColorStop(1, "rgb(60,36,26)"); return cg; });
    g.fillRect(266, 384, 146, 56);
    g.fillStyle = "rgb(150,98,62)"; g.fillRect(262, 380, 150, 5);
    g.fillStyle = `rgba(255,200,130,${0.25 * lampA})`; g.fillRect(262, 380, 150, 1.5);
    g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 1;
    g.beginPath(); for (let x = 290; x < 410; x += 30) { g.moveTo(x, 390); g.lineTo(x, 436); } g.stroke();
    // 算盘
    g.fillStyle = "#3a2418"; g.fillRect(278, 371, 34, 9);
    g.fillStyle = "#c9a646"; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(282 + i * 5.3, 375.5, 1.6, 0, TAU); g.fill(); }
    // 盖过章的保单
    if (sealFlash > 0) {
      g.globalAlpha = Math.min(1, sealFlash * 2);
      g.fillStyle = "#efe6cf"; g.fillRect(316, 372, 18, 8);
      g.fillStyle = "#b83a2e"; g.fillRect(322, 373, 6, 6); g.globalAlpha = 1;
    }
    // 钱堆：随金库增减
    coinShown += (coinCount - coinShown) * Math.min(1, dtG * 4);
    const n = Math.round(coinShown);
    for (let i = 0; i < n; i++) {
      const col = i % 2, row = Math.floor(i / 2), x = 372 + col * 20, y = 377 - row * 3;
      g.fillStyle = (i + row) % 2 ? "#b8913a" : "#d8b65a"; g.beginPath(); g.ellipse(x, y, 9, 2.6, 0, 0, TAU); g.fill();
      g.fillStyle = "rgba(255,240,190,0.5)"; g.fillRect(x - 4, y - 1.2, 8, 0.8);
    }
    g.fillStyle = rgb(mix(env.ground2, [30, 30, 30], 0.25)); g.fillRect(246, 440, 170, 6);
    g.fillStyle = rgb(mix(env.ground, [255, 255, 255], 0.1), 0.6); g.fillRect(246, 440, 170, 1);
  }
  function lanternPos(L, out) {
    const a = 0.07 * Math.sin(T * 1.3 + L.ph) + 0.04 * Math.sin(T * 2.9 + L.ph) + wind * 0.08;
    out.a = a; out.cx = L.x + Math.sin(a) * 26; out.cy = L.y + Math.cos(a) * 26; return out;
  }
  const LP = { a: 0, cx: 0, cy: 0 };
  function lanternBody(g, cx, cy, a, r, on) {
    g.save(); g.translate(cx, cy + r * 0.6); g.rotate(-a);
    g.fillStyle = `rgb(${(170 + 60 * on) | 0},${(60 + 80 * on) | 0},${(40 + 40 * on) | 0})`;
    g.beginPath(); g.ellipse(0, 0, r * 0.83, r, 0, 0, TAU); g.fill();
    g.globalAlpha = 0.5 + on * 0.5; g.drawImage(SPR.glow, -r * 0.8, -r * 0.9, r * 1.5, r * 1.6); g.globalAlpha = 1;
    g.strokeStyle = "rgba(90,20,14,0.5)"; g.lineWidth = 0.7;
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.ellipse(0, 0, Math.abs(i) * r * 0.5 + 1, r, 0, 0, TAU); g.stroke(); }
    g.fillStyle = "#211a16"; g.fillRect(-r * 0.42, -r * 1.17, r * 0.84, r * 0.25); g.fillRect(-r * 0.42, r * 0.92, r * 0.84, r * 0.25);
    g.strokeStyle = "#c9a646"; g.lineWidth = 0.8;
    g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(i * 1.5, r * 1.17); g.lineTo(i * 1.7 + Math.sin(T * 2 + i) * 0.8, r * 2); } g.stroke();
    g.restore();
  }
  const FEST = Array.from({ length: 10 }, () => [0, 0]);
  function festPts() {
    for (let i = 0; i <= 9; i++) { const u = i / 9; FEST[i][0] = lerp(-10, 252, u); FEST[i][1] = lerp(150, 214, u) + Math.sin(Math.PI * u) * 34 + Math.sin(T * 1.2 + i) * 1.2; }
    return FEST;
  }
  function drawLanterns(g, glow) {
    const on = 0.4 + env.lamp * 0.6, ga = 0.18 + env.lamp * 0.6;
    for (const L of lanterns) {
      const { a, cx, cy } = lanternPos(L, LP);
      if (glow) {
        const fl = 0.92 + 0.08 * Math.sin(T * 9 + L.ph * 3) * Math.sin(T * 5.3);
        g.globalAlpha = 0.6 * ga * fl; g.drawImage(SPR.glow, cx - 80, cy - 74, 160, 160);
        if (env.wet > 0.05) {
          g.globalAlpha = 0.32 * env.wet * ga; g.drawImage(SPR.glow, cx - 10 + Math.sin(T * 3) * 1.5, 440, 20, 110);
        }
        g.globalAlpha = 1;
        continue;
      }
      g.strokeStyle = "#1c1816"; g.lineWidth = 1; g.beginPath(); g.moveTo(L.x, L.y); g.lineTo(cx, cy - 4); g.stroke();
      lanternBody(g, cx, cy, a, 12, on);
    }
    if (env.fest > 0.02) {
      const pts = festPts();
      if (glow) {
        g.globalAlpha = env.fest * 0.45 * ga;
        pts.forEach(([x, y], i) => { if (i % 2) g.drawImage(SPR.glow, x - 32, y - 22, 64, 64); });
        g.globalAlpha = 1; return;
      }
      g.globalAlpha = env.fest; g.strokeStyle = "#2a201c"; g.lineWidth = 0.9;
      g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      pts.forEach(([x, y], i) => { if (i % 2) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 4); g.stroke(); lanternBody(g, x, y + 4, Math.sin(T * 1.5 + i) * 0.08, 7, on); }
        else { g.fillStyle = i % 4 ? "#c9a646" : "#b83a2e"; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.lineTo(x, y + 11); g.closePath(); g.fill(); } });
      g.globalAlpha = 1;
    }
  }
  function drawWillow(g) {
    const col = mix(env.willow, env.fog, 0.08);
    g.save(); g.translate(-camX * 0.6, -dy * 0 + Math.min(0, -dy));
    g.strokeStyle = rgb(col, 0.95); g.lineCap = "round";
    g.lineWidth = 6; g.beginPath(); g.moveTo(-10, 30); g.quadraticCurveTo(50, 10, 120, -6); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(30, 18); g.quadraticCurveTo(70, 26, 150, 14); g.stroke();
    for (const s of willow) {
      g.strokeStyle = rgb(col, 0.92 * s.a);
      g.lineWidth = 0.8; g.beginPath(); g.moveTo(s.x, s.y);
      let n = 0;
      for (let u = 0; u <= 1.0001; u += 0.08) {
        const sw = (Math.sin(T * 0.9 * s.w + s.ph + u * 2.2) * (4 + wind * 10) + wind * 12) * u * u;
        const x = s.x + sw, y = s.y + u * s.len; willowPts[n++] = x; willowPts[n++] = y; g.lineTo(x, y);
      }
      g.stroke();
      g.lineWidth = 1.7; g.beginPath();
      const cnt = n / 2;
      for (let i = 2; i < cnt; i++) {
        const x = willowPts[i * 2], y = willowPts[i * 2 + 1]; const sz = 1 - (i / cnt) * 0.4;
        if (i % 2) { g.moveTo(x - 0.5, y - 0.5); g.lineTo(x - 3.2 * sz, y + 3.5 * sz); }
        else { g.moveTo(x + 0.5, y - 0.5); g.lineTo(x + 3.2 * sz, y + 3.8 * sz); }
      }
      g.stroke();
    }
    g.restore();
  }
  function drawBamboo(g) {
    const col = mix(env.ink, [0, 0, 0], 0.25);
    const tex = tinted(SPR.bamboo, col);
    const sway = Math.sin(T * 0.8) * 0.012 + wind * 0.02 + Math.sin(T * 2.3) * 0.004;
    const bx = FG.x0 - camX * 0.7, by = FG.y0 + FG.h;
    g.save(); g.translate(bx, by); g.transform(1, 0, -sway, 1, 0, 0);
    g.globalAlpha = 0.96; g.drawImage(tex, 0, -FG.h, FG.w, FG.h); g.globalAlpha = 1;
    g.restore();
  }
  function drawBirds(g) {
    const a = (1 - clamp(env.rain, 0, 1)) * (1 - env.stars); if (a < 0.05) return;
    const bx = ((T * 16) % (W + 200)) - 100 + camX * 0.8, by = 150 + Math.sin(T * 0.3) * 10;
    g.strokeStyle = rgb(mix(env.m3, [0, 0, 0], 0.4), 0.7 * a); g.lineWidth = 1.2;
    g.beginPath();
    for (const b of birds) {
      const x = bx + b.dx, y = by + b.dy, f = Math.sin(T * 7 + b.ph) * 3;
      g.moveTo(x - 5, y - f); g.quadraticCurveTo(x - 2, y - 1, x, y); g.quadraticCurveTo(x + 2, y - 1, x + 5, y - f);
    }
    g.stroke();
  }
  function drawBeams(g) {
    const a = env.sunA * env.beams; if (a < 0.02) return;
    const sx = env.sunX + camX, sy = env.sunY;
    g.save(); g.globalCompositeOperation = "screen";
    for (let i = 0; i < 5; i++) {
      const an = 0.42 + i * 0.15 + Math.sin(T * 0.1 + i) * 0.03;
      const len = 700, w0 = 6, w1 = 40 + i * 12 + Math.sin(T * 0.3 + i * 2) * 8;
      g.fillStyle = cached("beam" + i, envVer, () => { const gr = g.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, rgb(env.sun, 0.16)); gr.addColorStop(1, rgb(env.sun, 0)); return gr; });
      g.globalAlpha = Math.min(1, a * (0.7 + 0.3 * Math.sin(T * 0.4 + i * 1.7)));
      g.save(); g.translate(sx, sy); g.rotate(an);
      g.beginPath(); g.moveTo(0, -w0); g.lineTo(len, -w1); g.lineTo(len, w1); g.lineTo(0, w0); g.fill();
      g.restore();
    }
    g.fillStyle = rgb(env.sun);
    for (const m of motes) {
      const x = m.x + Math.sin(T * 0.3 + m.p) * 12 + camX * 0.3, y = m.y + Math.sin(T * 0.2 + m.p * 2) * 8;
      g.globalAlpha = (0.25 + 0.25 * Math.sin(T * 1.5 + m.p)) * Math.min(1, a);
      g.fillRect(x - m.s, y - m.s, m.s * 2, m.s * 2);
    }
    g.restore();
  }
  function drawFlies(g) {
    const a = env.stars * (1 - clamp(env.rain, 0, 1)); if (a < 0.05) return;
    g.save(); g.globalCompositeOperation = "lighter";
    for (const f of flies) {
      const x = f.x + Math.sin(T * 0.4 * f.s + f.p) * 22 + camX * 0.3, y = f.y + Math.sin(T * 0.7 * f.s + f.p * 2) * 10;
      g.globalAlpha = a * Math.max(0, Math.sin(T * 1.6 * f.s + f.p)) ** 2;
      g.drawImage(SPR.fly, x - 6, y - 6, 12, 12);
    }
    g.restore();
  }
  function drawRain(g, dt) {
    const a = clamp(env.rain, 0, 1.6); if (a < 0.02) return;
    const al = clamp(a, 0, 1);
    // 远处雨幕
    const sheet = SPR.rain, sw = 128, sh = 256;
    g.globalAlpha = 0.18 * al + 0.1 * Math.max(0, a - 1);
    const ox = (T * 90) % sw, oy = (T * 700) % sh;
    for (let x = -sw + ox - 40; x < W + 20; x += sw) for (let y = -dy - sh + oy; y < H - dy; y += sh) g.drawImage(sheet, x, y, sw, sh);
    g.globalAlpha = 1;
    const n = Math.max(Math.floor(drops.length * clamp(a / 1.6, 0, 1)), a > 0.05 ? 80 : 0);
    g.lineCap = "round"; g.strokeStyle = g.fillStyle = "rgb(225,235,242)";
    for (let i = 0; i < n; i++) {
      const d = drops[i]; const sp = 520 + 520 * d.z;
      d.x += sp * (0.16 + wind * 0.08) * dt; d.y += sp * dt;
      if (d.y > d.landY) {
        if (d.z > 0.45 && Math.random() < 0.8) { const s = splashes[splI]; splI = (splI + 1) % SPL_N; s.x = d.x; s.y = d.landY; s.t = 0; s.z = d.z; }
        resetDrop(d, false); continue;
      }
      const l = 8 + 16 * d.z;
      g.globalAlpha = (0.12 + 0.32 * d.z) * al; g.lineWidth = 0.5 + d.z * 0.9;
      g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x - l * 0.16, d.y - l); g.stroke();
    }
    g.lineWidth = 0.8;
    for (const s of splashes) {
      if (s.t > 0.4) continue;
      s.t += dt;
      const u = s.t / 0.4, r = 2 + 8 * u * s.z;
      g.globalAlpha = 0.5 * (1 - u) * al;
      g.beginPath(); g.ellipse(s.x, s.y, r, r * 0.28, 0, 0, TAU); g.stroke();
      // 溅起的小水珠
      if (u < 0.6) { const h = Math.sin(Math.PI * u / 0.6) * 6 * s.z; g.fillRect(s.x - r * 0.6, s.y - h, 1.2, 1.2); g.fillRect(s.x + r * 0.5, s.y - h * 0.8, 1.2, 1.2); }
    }
    g.globalAlpha = 1;
  }
  function drawBolt(g) {
    if (boltT <= 0) return;
    g.save(); g.globalCompositeOperation = "lighter";
    g.strokeStyle = `rgba(235,240,255,${Math.min(1, boltT * 4).toFixed(3)})`; g.lineCap = "round"; g.lineJoin = "round";
    for (const w of [5, 1.6]) {
      g.lineWidth = w; g.globalAlpha = w > 2 ? 0.25 : 1;
      g.beginPath(); g.moveTo(bolt[0], bolt[1]); for (let i = 2; i < bolt.length; i += 2) g.lineTo(bolt[i], bolt[i + 1]); g.stroke();
    }
    g.restore();
  }
  // 金币飞行
  const coinsFx = [];
  function drawCoins(g, dt) {
    for (let i = coinsFx.length - 1; i >= 0; i--) {
      const c = coinsFx[i]; c.t += dt; const u = (c.t - c.delay) / c.dur;
      if (u < 0) continue;
      if (u >= 1) { coinsFx.splice(i, 1); if (c.onLand) c.onLand(); continue; }
      const e = easeIO(u), x = lerp(c.x0, c.x1, e), y = lerp(c.y0, c.y1, e) - Math.sin(Math.PI * u) * c.arc;
      const sx = Math.abs(Math.cos(c.t * 9 + c.p));
      g.drawImage(SPR.coinGlow, x - 14, y - 14, 28, 28);
      g.save(); g.translate(x, y); g.scale(0.25 + 0.75 * sx, 1);
      g.fillStyle = "#e0bf5e"; g.beginPath(); g.arc(0, 0, 5.5, 0, TAU); g.fill();
      g.strokeStyle = "#8a6a22"; g.lineWidth = 0.9; g.stroke(); g.strokeRect(-1.6, -1.6, 3.2, 3.2);
      g.restore();
    }
  }
  function post(g) {
    g.save(); g.setTransform(k, 0, 0, k, 0, 0);
    g.globalCompositeOperation = "soft-light"; g.fillStyle = rgb(env.grade, env.gradeA * 3); g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
    if (flash > 0.01) { g.fillStyle = `rgba(235,240,255,${(flash * 0.55).toFixed(3)})`; g.fillRect(0, 0, W, H); }
    // 墨溅
    for (let i = splats.length - 1; i >= 0; i--) {
      const s = splats[i]; s.t += dtG;
      if (s.t > 2.6) { splats.splice(i, 1); continue; }
      const grow = 1 - Math.pow(1 - Math.min(1, s.t / 0.14), 3), fade = s.t < 1.4 ? 1 : 1 - (s.t - 1.4) / 1.2;
      g.save(); g.translate(s.x, s.y); g.rotate(s.rot); g.scale(s.sc * (0.55 + 0.45 * grow), s.sc * (0.55 + 0.45 * grow));
      g.globalAlpha = 0.88 * fade; g.drawImage(tinted(SPR.splats[s.v], [16, 13, 19]), -128, -128 + Math.max(0, s.t - 0.6) * 10, 256, 256);
      g.restore();
    }
    g.globalAlpha = 1;
    g.fillStyle = cached("vig", Math.round(H), () => {
      const v = g.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.78);
      v.addColorStop(0, "rgba(10,8,14,0)"); v.addColorStop(1, "rgba(10,8,14,0.55)");
      return v;
    });
    g.fillRect(0, 0, W, H);
    g.restore();
    if (grain) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "overlay"; g.globalAlpha = 0.09; g.fillStyle = grain; g.fillRect(0, 0, cv.width, cv.height); g.restore(); }
  }

  // ================= 主循环 =================
  const figs = new Set();
  const streetFigs = [];
  const byY = (a, b) => a.y - b.y;
  let keeper = null, farWalker = null;
  let last = 0, idleCount = 6;
  function frame(now) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now; dtG = dt; T += dt;
    stepEnv(dt);
    wind = 0.3 + 0.3 * Math.sin(T * 0.35) + clamp(env.rain, 0, 1.6) * 0.4;
    flash *= Math.exp(-dt * 5);
    boltT -= dt;
    sealFlash = Math.max(0, sealFlash - dt * 0.6);
    // 镜头：缓慢摇摆 + 上下取景过渡 + 震屏
    camX = Math.sin(T * 0.13) * 5 + Math.sin(T * 0.051 + 1) * 4;
    groundFrac += (groundTarget - groundFrac) * (1 - Math.exp(-dt * 2.2));
    dy = groundFrac * H - G;
    shakeA *= Math.exp(-dt * 5.5);
    if (shakeA > 0.01) { shX = (Math.random() - 0.5) * 9 * shakeA; shY = (Math.random() - 0.5) * 7 * shakeA; } else shX = shY = 0;
    // 掌柜闲时拨拨算盘、数数钱
    if (keeper && (idleCount -= dt) < 0) { idleCount = 7 + Math.random() * 7; if (!keeper.acts.length) keeper.act("count"); }
    figs.forEach((f) => { if (f.dead) figs.delete(f); else f.update(dt); });

    const g = ctx;
    g.setTransform(k, 0, 0, k, shX * k, (dy + shY) * k);   // 世界坐标
    drawSky(g); drawBeams(g); drawBolt(g); drawBirds(g); drawMountains(g); drawVillage(g); drawFlies(g);
    figs.forEach((f) => { if (f.layer === "far") f.draw(g); });
    drawStreet(g); drawShopBack(g);
    figs.forEach((f) => { if (f.layer === "shop") f.draw(g); });
    drawShopFront(g);
    g.save(); g.globalCompositeOperation = "lighter"; drawLanterns(g, true); g.restore();
    drawLanterns(g, false);
    streetFigs.length = 0;
    figs.forEach((f) => { if (f.layer === "street") streetFigs.push(f); });
    streetFigs.sort(byY);
    for (const f of streetFigs) f.draw(g);
    drawCoins(g, dt);
    mistBand(g, G + 4, 40, 16, env.mist * 0.3, -0.3);
    drawBamboo(g);
    drawRain(g, dt); drawWillow(g); post(g);
    requestAnimationFrame(frame);
  }

  // ================= 对外接口 =================
  const Scene = {
    SPOT: { cust: 196, boss: 300, left: -45, right: 445, coinsAt: [382, 372], ground: G },
    init(canvas) {
      cv = canvas; ctx = cv.getContext("2d");
      resize();
      window.addEventListener("resize", resize);
      if (window.ResizeObserver) new ResizeObserver(resize).observe(cv);
      keeper = new Fig("keeper", { x: 356, y: 444, s: 0.8, dir: -1, layer: "shop" });
      figs.add(keeper);
      farWalker = new Fig("scholar", { x: 430, y: 432, s: 0.48, fogMix: 0.42, rim: false, dir: -1, layer: "far", vmax: 40 });
      figs.add(farWalker);
      (async () => { for (;;) { farWalker.x = 430; await farWalker.walkTo(-40); await sleep(4000); await farWalker.walkTo(430); await sleep(3000); } })();
      requestAnimationFrame(frame);
    },
    resize,
    // 取景：街面落在画面高度的 frac 处（底部面板之上）
    setGround(frac, instant) { groundTarget = clamp(frac, 0.42, 0.8); if (instant) { groundFrac = groundTarget; dy = groundFrac * H - G; } },
    // 屏幕坐标（clientX/Y）→ 世界坐标
    toWorld(cx, cy) {
      const r = cv.getBoundingClientRect();
      return [((cx - r.left) / r.width) * W, ((cy - r.top) / r.height) * H - dy];
    },
    // 世界坐标 → 相对画布左上角的 CSS 像素
    toScreen(wx, wy) {
      const r = cv.getBoundingClientRect();
      return [(wx / W) * r.width, ((wy + dy) / H) * r.height];
    },
    // kind: dawn / day / dusk / night / rain / sun ； p 为降雨概率（白天越大越阴）； opts.late 0..1 白天往傍晚推
    sky(kind, p = 0, opts = {}) {
      let t;
      if (kind === "day") { t = blend(ENV.day, ENV.overcast, clamp(p, 0, 1) * 0.9); if (opts.late) t = blend(t, ENV.dusk, clamp(opts.late, 0, 1) * 0.32); }
      else if (kind === "sun") t = JSON.parse(JSON.stringify(ENV.day));
      else t = JSON.parse(JSON.stringify(ENV[kind]));
      t.rain = kind === "rain" ? (opts.rain || 1) : 0;
      t.wet = kind === "rain" ? 1 : 0;
      t.fest = target.fest;
      target = t;
      envRate = opts.fast ? 6 : opts.rate || 1.4;
    },
    festival(on) { target.fest = on ? 1 : 0; },
    flash() {
      flash = 1; boltT = 0.35;
      let x = 60 + Math.random() * 220, y = -dy - 10;
      const yEnd = 300 + Math.random() * 60, n = bolt.length / 2;
      for (let i = 0; i < n; i++) { bolt[i * 2] = x; bolt[i * 2 + 1] = y; x += (Math.random() - 0.5) * 34; y += (yEnd - (-dy - 10)) / (n - 1); }
    },
    shake(a = 1) { shakeA = Math.max(shakeA, a); },
    splash(sc = 1) {
      splats.push({ x: W * (0.3 + Math.random() * 0.4), y: H * (0.3 + Math.random() * 0.15), rot: Math.random() * TAU, sc: sc * (0.9 + Math.random() * 0.3), v: splats.length % 2, t: 0 });
    },
    spawn(key, x, opts = {}) {
      const boss = LOOKS[key] && LOOKS[key].boss;
      const f = new Fig(key, Object.assign({ x, y: boss ? G + 10 : G, s: boss ? 0.9 : 0.86, dir: x < 200 ? 1 : -1 }, opts));
      figs.add(f);
      return f;
    },
    clear() { figs.forEach((f) => { if (f !== keeper && f !== farWalker) f.remove(); }); },
    get keeper() { return keeper; },
    stamp(onHit) {
      return keeper.act("stamp", { onHit: () => { sealFlash = 1; onHit && onHit(); } });
    },
    count() { idleCount = 8; keeper.act("count"); keeper.emote("coin"); },
    coins(n, from, to, onEach) {
      const [x0, y0] = from, [x1, y1] = to;
      for (let i = 0; i < n; i++) coinsFx.push({ x0: x0 + (Math.random() - 0.5) * 14, y0: y0 + (Math.random() - 0.5) * 8, x1: x1 + (Math.random() - 0.5) * 10, y1,
        t: 0, delay: i * 0.07, dur: 0.6 + Math.random() * 0.15, arc: 40 + Math.random() * 25, p: Math.random() * 6, onLand: onEach });
    },
    coinStack(cash) { coinCount = clamp(Math.round(cash / 110), 0, 22); },
    // 图鉴/分店用的剪影小像；bust 为头肩特写（对话框头像）
    portrait(key, w = 140, h = 190, bust) {
      const f = new Fig(key, { x: 0, y: 0, s: 1, dir: 1, rim: false });
      for (let i = 0; i < 30; i++) f.update(1 / 60);
      const c = document.createElement("canvas"); c.width = w * 2; c.height = h * 2;
      const g = c.getContext("2d");
      if (bust) {
        const sc = (h * 2) / 92, [hx, hy] = f.P.head;
        g.setTransform(sc, 0, 0, sc, w - hx * sc, h * 2 * 0.5 - (hy + 8) * sc);
      } else {
        const sc = (h * 2) / 200;
        g.setTransform(sc, 0, 0, sc, w, h * 2 - 12 * sc);
      }
      f.shape(g, "#2b2a33", "#55535e");
      f.color(g);
      return c.toDataURL();
    },
    LOOKS,
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  window.Scene = Scene;
})();
