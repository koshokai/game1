/* 晴雨保险行 · 画面样片
   水墨分层远景 + 剪影人物（轮廓光）+ 实时光影/雾/雨。全部 Canvas 实时绘制。 */
(() => {
  "use strict";
  const W = 400, H = 540, G = 478;          // 逻辑画布 & 人物脚底线
  const TAU = Math.PI * 2;
  const cv = document.getElementById("c");
  const ctx = cv.getContext("2d");
  let k = 1;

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

  // ---------- 色板（晨 / 暮 / 雨），切换时平滑过渡 ----------
  const PAL = {
    day: { skyTop: "#8fb0c4", skyBot: "#ece4d2", sun: "#fff4d8", sunA: 0.85, sunX: 74, sunY: 118,
      fog: "#dfe1d8", m0: "#a3b1b2", m1: "#8a9b9b", m2: "#6c7f7c", m3: "#53655f",
      field: "#a9ad8c", wall: "#efebe2", roof: "#3c3f47", ground: "#c3bba9", ground2: "#a59c88",
      ink: "#34343e", rim: "#fff3d2", rimA: 0.9, lx: -0.75, ly: -0.65, lamp: 0.15, rain: 0,
      willow: "#3d4b3d", grade: "#f6dcae", gradeA: 0.10, cloud: "#ffffff", cloudA: 0.75, shadowA: 0.32 },
    dusk: { skyTop: "#34405f", skyBot: "#f0a46a", sun: "#ffd08c", sunA: 0.95, sunX: 92, sunY: 292,
      fog: "#c99883", m0: "#8f7b88", m1: "#715f70", m2: "#544759", m3: "#3a3141",
      field: "#6d5a56", wall: "#d9c3b6", roof: "#2c2731", ground: "#82706a", ground2: "#5f504e",
      ink: "#1d1a22", rim: "#ffb46c", rimA: 1, lx: 0.95, ly: -0.3, lamp: 1, rain: 0,
      willow: "#2a2430", grade: "#ff9a5c", gradeA: 0.12, cloud: "#ffc49a", cloudA: 0.6, shadowA: 0.22 },
    rain: { skyTop: "#47525d", skyBot: "#8d989c", sun: "#ffffff", sunA: 0, sunX: 74, sunY: 140,
      fog: "#8f999c", m0: "#7a858d", m1: "#69747c", m2: "#59646c", m3: "#46505a",
      field: "#5e6862", wall: "#c3c7c6", roof: "#2d3238", ground: "#5d6367", ground2: "#474c51",
      ink: "#1b1d23", rim: "#d6e6ef", rimA: 0.7, lx: 0.1, ly: -1, lamp: 0.85, rain: 1,
      willow: "#27302d", grade: "#3f5d73", gradeA: 0.16, cloud: "#6f7980", cloudA: 0.85, shadowA: 0.1 },
  };
  const env = {};
  const toEnv = (p) => { const o = {}; for (const key in p) o[key] = typeof p[key] === "string" ? hex(p[key]) : p[key]; return o; };
  let target = toEnv(PAL.day);
  Object.assign(env, JSON.parse(JSON.stringify(target)));
  function stepEnv(dt) {
    const t = 1 - Math.exp(-dt * 1.4);
    for (const key in target) {
      if (Array.isArray(target[key])) env[key] = mix(env[key], target[key], t);
      else env[key] = lerp(env[key], target[key], t);
    }
  }

  // ---------- 画布尺寸 ----------
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cssW = cv.parentElement.clientWidth;
    cv.style.height = (cssW * H) / W + "px";
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(((cssW * H) / W) * dpr);
    k = cv.width / W;
    buildGrain();
  }

  // 纸纹
  let grain = null;
  function buildGrain() {
    const g = document.createElement("canvas"); g.width = g.height = 180;
    const gc = g.getContext("2d"); const id = gc.createImageData(180, 180); const r = mulberry(7);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = 128 + (r() - 0.5) * 90; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255;
    }
    gc.putImageData(id, 0, 0);
    grain = ctx.createPattern(g, "repeat");
  }

  // ---------- 人物：剪影骨骼 ----------
  function ik(ax, ay, tx, ty, l1, l2, bend) {
    let dx = tx - ax, dy = ty - ay; let d = Math.hypot(dx, dy) || 0.001; const m = l1 + l2 - 0.01;
    if (d > m) { dx *= m / d; dy *= m / d; d = m; }
    const th = Math.atan2(dy, dx);
    const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    const an = th - bend * a;
    return { jx: ax + Math.cos(an) * l1, jy: ay + Math.sin(an) * l1, ex: ax + dx, ey: ay + dy };
  }
  // 折线在某个 y 处的 x
  function xAtY(pts, y) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      if ((y >= y1 && y <= y2) || (y <= y1 && y >= y2)) { const t = (y - y1) / ((y2 - y1) || 1e-6); return lerp(x1, x2, t); }
    }
    return pts[pts.length - 1][0];
  }

  const LOOKS = {
    farmer: { robe: "short", hat: "straw", prop: "pole", stride: 98, vmax: 74 },
    lady: { robe: "long", slim: true, hat: "bun", prop: "umbrella", stride: 80, vmax: 58 },
    scholar: { robe: "long", hat: "cap", prop: null, stride: 100, vmax: 66 },
  };

  class Fig {
    constructor(look, opts) {
      const L = LOOKS[look];
      Object.assign(this, { look: L, x: -80, y: G, s: 0.86, dir: 1, faceS: 1, faceFrom: 1, faceT: 1, v: 0,
        vmax: L.vmax, stride: L.stride, Le: L.stride, phase: 0, amp: 0, t: Math.random() * 10, target: null,
        hemF: 9, hemB: -11, hvF: 0, hvB: 0, th: [0, 0], om: [0, 0], lastV: 0, fogMix: 0, rim: true,
        ribbon: 0, ribbonV: 0, visible: true }, opts || {});
      this.cv = document.createElement("canvas");
      this.c = this.cv.getContext("2d");
    }
    async walkTo(x) {
      const d = Math.sign(x - this.x) || this.dir;
      if (d !== this.dir) await this.turn(d);
      return new Promise((r) => { this.target = x; this.res = r; });
    }
    turn(d) {
      return new Promise((r) => {
        if (d === this.dir) return r();
        this.dir = d; this.faceFrom = this.faceS; this.faceT = 0; this.turnRes = r;
      });
    }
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
        if (dist > 0.2) vt = Math.min(this.vmax, Math.sqrt(2 * 95 * dist));
        else this.target = null;
      }
      const rate = vt > this.v ? 2.2 : 7;
      this.v += (vt - this.v) * Math.min(1, dt * rate);
      if (this.target == null && this.v < 0.6) this.v = 0;
      let dx = this.v * dt;
      if (this.target != null) dx = Math.min(dx, Math.max(0, dist));
      this.x += dx * this.dir;
      if (this.target == null && this.v === 0 && this.res) { const r = this.res; this.res = null; r(); }

      // 步态：相位按走过的距离推进 → 落地脚不打滑
      const sp = this.v / this.vmax;
      this.Le = this.stride * clamp(sp, 0.32, 1);
      this.phase += (dx / this.s) / this.Le;
      const at = clamp(sp / 0.35, 0, 1);
      this.amp += (at - this.amp) * Math.min(1, dt * 6);

      const acc = (this.v - this.lastV) / Math.max(dt, 1e-4); this.lastV = this.v;
      this.pose(dt, acc / this.s);
    }
    pose(dt, accU) {
      const a = this.amp, ph = this.phase, L = this.Le, t = this.t;
      const bob = 1.8 * a * Math.cos(TAU * 2 * (ph - 0.3));
      const breathe = Math.sin(t * 1.7) * (1 - a);
      const sway = Math.sin(t * 0.55) * 1.4 * (1 - a);
      const P = { bob, breathe };
      P.hip = [sway, -72 + bob + breathe * 0.25];
      P.feet = []; P.knees = []; P.pitch = [];
      for (let i = 0; i < 2; i++) {
        const s = frac(ph + i * 0.5);
        let rx, ry = 0, pitch = 0;
        if (s < 0.6) {
          const u = s / 0.6; rx = L * (0.3 - 0.6 * u);
          if (s < 0.1) pitch = -0.22 * (1 - s / 0.1);
          else if (s > 0.44) pitch = 0.5 * ((s - 0.44) / 0.16);
        } else {
          const u = (s - 0.6) / 0.4, e = ease(u);
          rx = -0.3 * L + L * e - 0.4 * L * u;
          ry = -(5 + L * 0.04) * Math.sin(Math.PI * u);
          pitch = lerp(0.5, -0.22, ease(u));
        }
        const stand = i === 0 ? 4 : -5;
        let ax = lerp(stand, rx, a), ay = -4 + ry * a; pitch *= a;
        if (pitch > 0 && ry === 0) {          // 蹬地：绕脚尖转，脚跟抬起
          const px = ax + 11, py = 0;
          ax = px - 11 * Math.cos(pitch) + 4 * Math.sin(pitch);
          ay = py - 11 * Math.sin(pitch) - 4 * Math.cos(pitch);
        }
        const j = ik(P.hip[0] + (i ? -2 : 2), P.hip[1], ax, ay, 35, 34, 1);
        P.knees.push([j.jx, j.jy]); P.feet.push([j.ex, j.ey]); P.pitch.push(pitch);
      }
      const lean = 0.035 + 0.06 * a;
      P.neck = [P.hip[0] + Math.sin(lean) * 45, P.hip[1] - 45 + breathe * 0.5];
      const nod = Math.sin(t * 0.9) * 0.6 * (1 - a);
      P.head = [P.neck[0] + 3.5, P.neck[1] - 13 + 0.8 * a * Math.cos(TAU * 2 * (ph - 0.38)) + nod];
      P.sh = [P.neck[0] - 1, P.neck[1] + 6];

      // 手臂
      P.arms = [];
      for (let j = 0; j < 2; j++) {
        const sw = 0.4 * a * Math.cos(TAU * (ph + (j === 0 ? 0.5 : 0))) + (1 - a) * (0.05 + 0.025 * Math.sin(t * 1.1 + j));
        const bend = 0.22 + 0.4 * Math.max(0, sw) + (1 - a) * 0.05;
        const a1 = Math.PI / 2 - sw, a2 = a1 - bend;
        const ex = P.sh[0] + Math.cos(a1) * 25, ey = P.sh[1] + Math.sin(a1) * 25;
        P.arms.push({ ex, ey, hx: ex + Math.cos(a2) * 23, hy: ey + Math.sin(a2) * 23 });
      }
      const lk = this.look;
      if (lk.prop === "pole") {
        const py = P.sh[1] - 4;
        P.pole = { y: py, x1: P.sh[0] - 50, x2: P.sh[0] + 50, sag: 2 + 3 * a * Math.cos(TAU * 2 * (ph - 0.1)) };
        let r = ik(P.sh[0], P.sh[1], P.sh[0] + 20, py + 1, 25, 23, -1); P.arms[0] = { ex: r.jx, ey: r.jy, hx: r.ex, hy: r.ey };
        r = ik(P.sh[0] - 2, P.sh[1], P.sh[0] - 20, py + 1, 25, 23, 1); P.arms[1] = { ex: r.jx, ey: r.jy, hx: r.ex, hy: r.ey };
        // 箩筐摆：受行走加速度与步伐颠簸驱动的单摆
        for (let i = 0; i < 2; i++) {
          const l = 40, g = 860;
          const force = -(g / l) * Math.sin(this.th[i]) - (accU / l) * Math.cos(this.th[i]) - 2.2 * this.om[i]
            + 9 * a * Math.sin(TAU * 2 * ph + i);
          this.om[i] += force * dt; this.th[i] += this.om[i] * dt;
        }
      }
      if (lk.prop === "umbrella") {
        const hx = P.neck[0] + 11, hy = P.neck[1] + 20;
        const r = ik(P.sh[0], P.sh[1], hx, hy, 25, 23, -1);
        P.arms[0] = { ex: r.jx, ey: r.jy, hx: r.ex, hy: r.ey };
        P.umb = { bx: hx + 1, by: hy + 10, tx: hx - 8, ty: P.head[1] - 34 + bob * 0.4, tilt: -0.14 + 0.025 * a * Math.sin(TAU * 2 * ph) };
      }

      // 衣摆：弹簧跟随腿，自然拖后、回弹
      const long = lk.robe === "long";
      P.hemY = long ? -15 : P.hip[1] + 17;
      const legX = (i) => xAtY([P.hip, P.knees[i], P.feet[i]], P.hemY);
      const fx = Math.max(legX(0), legX(1)), bx = Math.min(legX(0), legX(1));
      const tf = fx + (long ? (lk.slim ? 7 : 9) : 9) + (long ? 3 : 0), tb = bx - (long ? (lk.slim ? 8 : 10) : 9) - (long ? 3 : 0);
      const kS = 230, cS = 15;
      this.hvF += ((tf - this.hemF) * kS - this.hvF * cS) * dt; this.hemF += this.hvF * dt;
      this.hvB += ((tb - this.hemB) * kS - this.hvB * cS) * dt; this.hemB += this.hvB * dt;
      P.hemF = this.hemF; P.hemB = this.hemB;
      // 巾带
      const rt = clamp(-0.25 - this.v / this.s * 0.008 - 0.12 * a * Math.sin(TAU * 2 * ph), -1.2, 0.2);
      this.ribbonV += ((rt - this.ribbon) * 60 - this.ribbonV * 7) * dt; this.ribbon += this.ribbonV * dt;
      this.P = P;
    }

    // 剪影主体：单色绘制（far 色用于远侧肢体，读得出层次）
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
        if (sleeve) { // 宽袖垂下
          const mx = lerp(A.ex, A.hx, 0.75), my = lerp(A.ey, A.hy, 0.75);
          c.beginPath(); c.moveTo(A.ex, A.ey); c.quadraticCurveTo(mx - 3, my + 10, mx + 2, my + 4); c.lineTo(mx, my); c.closePath(); c.fill();
        }
        c.beginPath(); c.arc(A.hx, A.hy, 3.6, 0, TAU); c.fill();
      };
      const long = lk.robe === "long";
      const lw = long ? [9, 7.5] : [12, 9.5];
      // 远侧
      c.fillStyle = c.strokeStyle = far;
      leg(1, lw[0], lw[1]); arm(1, long);
      if (P.pole) this.poleBack(c);
      // 近侧 + 身体
      c.fillStyle = c.strokeStyle = col;
      leg(0, lw[0], lw[1]);
      const [nx, ny] = P.neck, [hx, hy] = P.hip, hemY = P.hemY, hf = P.hemF, hb = P.hemB, br = P.breathe;
      const slim = lk.slim ? -2 : 0;
      c.beginPath();
      c.moveTo(nx - 4, ny);
      c.quadraticCurveTo(nx + 7, ny + 1, nx + 10 + slim, ny + 8);
      c.quadraticCurveTo(nx + 13 + br * 0.6 + slim, ny + 22, hx + 9 + slim, hy - 2);
      c.quadraticCurveTo(lerp(hx + 9, hf, 0.6) + 2, lerp(hy, hemY, 0.5), hf, hemY);
      c.quadraticCurveTo((hf + hb) / 2, hemY + (long ? 5 : 3), hb, hemY);
      c.quadraticCurveTo(lerp(hx - 11, hb, 0.6) - 2, lerp(hy, hemY, 0.5), hx - 11 - slim, hy);
      c.quadraticCurveTo(nx - 13 - slim, ny + 20, nx - 9, ny + 4);
      c.closePath(); c.fill();
      // 颈 + 头
      c.lineWidth = 7; c.beginPath(); c.moveTo(nx, ny + 2); c.lineTo(P.head[0] - 2, P.head[1] + 6); c.stroke();
      const [qx, qy] = P.head;
      c.beginPath(); c.ellipse(qx, qy, 9.6, 10.8, 0.08, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(qx + 8.5, qy - 2); c.lineTo(qx + 11.6, qy + 2.6); c.lineTo(qx + 8.4, qy + 3.6); c.fill(); // 鼻
      c.beginPath(); c.moveTo(qx + 4, qy + 7); c.quadraticCurveTo(qx + 9, qy + 9, qx + 7.5, qy + 5); c.fill();        // 下巴
      this.hat(c, qx, qy);
      if (P.pole) this.poleFront(c);
      if (P.umb) { c.lineWidth = 1.8; c.beginPath(); c.moveTo(P.umb.bx, P.umb.by); c.lineTo(P.umb.tx, P.umb.ty); c.stroke(); }
      arm(0, long);
    }
    hat(c, qx, qy) {
      const h = this.look.hat;
      if (h === "straw") {
        c.save(); c.translate(qx + 1, qy - 4); c.rotate(-0.06 + this.P.bob * 0.01);
        c.beginPath(); c.moveTo(-27, 3); c.quadraticCurveTo(-8, -6, 0, -17); c.quadraticCurveTo(8, -6, 28, 3);
        c.quadraticCurveTo(0, 6, -27, 3); c.fill(); c.restore();
      } else if (h === "bun") {
        c.beginPath(); c.ellipse(qx - 7, qy - 9, 7, 6, -0.4, 0, TAU); c.fill();
        c.beginPath(); c.ellipse(qx - 2, qy - 4, 11, 8.5, 0, Math.PI, TAU); c.fill();
        c.lineWidth = 1.4; c.beginPath(); c.moveTo(qx - 17, qy - 13); c.lineTo(qx + 1, qy - 7); c.stroke();
      } else if (h === "cap") {
        c.beginPath(); c.moveTo(qx - 10, qy - 3); c.lineTo(qx - 9, qy - 15); c.lineTo(qx + 7, qy - 16); c.lineTo(qx + 10, qy - 4); c.closePath(); c.fill();
        // 巾带随风
        c.lineWidth = 2.4;
        for (let i = 0; i < 2; i++) {
          const an = Math.PI / 2 + 0.5 - this.ribbon * (1 + i * 0.25);
          const x1 = qx - 9, y1 = qy - 12, l = 22 + i * 5;
          c.beginPath(); c.moveTo(x1, y1);
          c.quadraticCurveTo(x1 - 6, y1 + 8, x1 - Math.cos(an) * l, y1 + Math.sin(an) * l); c.stroke();
        }
      }
    }
    poleEnds() {
      const p = this.P.pole; return [[p.x1, p.y + p.sag], [p.x2, p.y + p.sag]];
    }
    poleBack(c) { this.basket(c, 0); }
    poleFront(c) {
      const p = this.P.pole;
      c.lineWidth = 3; c.beginPath(); c.moveTo(p.x1, p.y + p.sag); c.quadraticCurveTo(this.P.sh[0], p.y - p.sag * 0.6, p.x2, p.y + p.sag); c.stroke();
      this.basket(c, 1);
    }
    basket(c, i) {
      const [ex, ey] = this.poleEnds()[i]; const th = this.th[i]; const l = 40;
      const bx = ex + Math.sin(th) * l, by = ey + Math.cos(th) * l;
      c.lineWidth = 1.1; c.beginPath(); c.moveTo(ex, ey); c.lineTo(bx - 11, by); c.moveTo(ex, ey); c.lineTo(bx + 11, by); c.stroke();
      c.save(); c.translate(bx, by); c.rotate(-th * 0.6);
      c.beginPath(); c.moveTo(-13, 0); c.lineTo(13, 0); c.lineTo(10, 16); c.quadraticCurveTo(0, 19, -10, 16); c.closePath(); c.fill();
      c.beginPath(); c.arc(-5, -1, 5, Math.PI, TAU); c.arc(3, -1, 6, Math.PI, TAU); c.fill();
      c.restore();
    }
    // 有颜色的部分（伞面）
    color(c) {
      const U = this.P.umb; if (!U) return;
      c.save(); c.translate(U.tx, U.ty); c.rotate(U.tilt);
      const R = 46;
      const gr = c.createRadialGradient(0, 8, 4, 0, 10, R);
      gr.addColorStop(0, "rgba(212,92,64,0.95)"); gr.addColorStop(1, "rgba(122,36,30,0.97)");
      c.fillStyle = gr;
      c.beginPath(); c.moveTo(-R, 15);
      c.quadraticCurveTo(-R * 0.55, -6, 0, -7); c.quadraticCurveTo(R * 0.55, -6, R, 15);
      for (let i = 7; i >= 0; i--) { const x0 = -R + (2 * R * i) / 8; c.quadraticCurveTo(x0 + R / 8, 11, x0, 15); }
      c.fill();
      c.strokeStyle = "rgba(255,214,170,0.35)"; c.lineWidth = 0.8;
      for (let i = 1; i < 8; i++) { const x0 = -R + (2 * R * i) / 8; c.beginPath(); c.moveTo(0, -6); c.lineTo(x0, 14); c.stroke(); }
      c.fillStyle = "#2a1c18"; c.beginPath(); c.arc(0, -7, 2.2, 0, TAU); c.fill();
      c.restore();
    }
    render() {
      const s = this.s, bw = 220, bh = 270, gy = 26;
      const pw = Math.ceil(bw * s * k), phh = Math.ceil(bh * s * k);
      if (this.cv.width !== pw || this.cv.height !== phh) { this.cv.width = pw; this.cv.height = phh; }
      const c = this.c;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, pw, phh);
      const fs = this.faceS;
      const base = (ox, oy) => c.setTransform(k * s * fs, 0, 0, k * s, (bw * s / 2 + ox) * k, (bh * s - gy * s + oy) * k);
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
    draw(g) {
      if (!this.visible) return;
      this.render();
      const x0 = this.x - this.bw / 2, y0 = this.y - this.bh + this.gy;
      // 投影
      const sa = env.shadowA * (1 - this.fogMix);
      if (sa > 0.01) {
        const r = 30 * this.s;
        const sx = this.x - env.lx * 10 * this.s;
        const gr = g.createRadialGradient(sx, this.y, 1, sx, this.y, r);
        gr.addColorStop(0, `rgba(20,16,20,${sa})`); gr.addColorStop(1, "rgba(20,16,20,0)");
        g.save(); g.translate(0, this.y); g.scale(1, 0.18); g.translate(0, -this.y);
        g.fillStyle = gr; g.beginPath(); g.arc(sx, this.y, r, 0, TAU); g.fill(); g.restore();
      }
      // 雨天地面倒影
      if (env.rain > 0.05) {
        g.save(); g.globalAlpha = 0.22 * env.rain * (1 - this.fogMix);
        g.translate(0, this.y * 2 + 2); g.scale(1, -1);
        g.drawImage(this.cv, x0, y0, this.bw, this.bh); g.restore();
      }
      g.drawImage(this.cv, x0, y0, this.bw, this.bh);
    }
  }

  // ---------- 场景元素 ----------
  const MOUNT = [
    { base: 312, amp: 132, f: 0.0065, seed: 3.1, par: 0.04 },
    { base: 340, amp: 92, f: 0.0095, seed: 9.7, par: 0.08 },
    { base: 366, amp: 62, f: 0.014, seed: 21.3, par: 0.14 },
    { base: 392, amp: 40, f: 0.02, seed: 40.9, par: 0.22 },
  ];
  const clouds = Array.from({ length: 6 }, (_, i) => {
    const r = mulberry(100 + i);
    return { x: r() * 520 - 60, y: 40 + r() * 140, w: 70 + r() * 90, sp: 3 + r() * 5,
      puffs: Array.from({ length: 6 }, () => [r() * 2 - 1, r() * 0.6 - 0.3, 0.35 + r() * 0.45]) };
  });
  const willow = Array.from({ length: 16 }, (_, i) => {
    const r = mulberry(500 + i);
    return { x: -12 + r() * 120, y: -6 + r() * 20, len: 50 + r() * 120, ph: r() * TAU, w: 0.8 + r() * 0.6, a: 0.45 + r() * 0.5 };
  });
  const birds = Array.from({ length: 5 }, (_, i) => ({ dx: i * 14 + (i % 2) * 6, dy: (i % 3) * 7 - i * 1.5, ph: i * 1.3 }));
  const motes = Array.from({ length: 34 }, (_, i) => { const r = mulberry(900 + i); return { x: r() * 260, y: 120 + r() * 300, p: r() * TAU, s: 0.6 + r() * 1.3 }; });
  const drops = Array.from({ length: 260 }, () => newDrop(true));
  const splashes = [];
  function newDrop(init) {
    const z = 0.25 + Math.random() * 0.75;
    return { x: Math.random() * (W + 120) - 60, y: init ? Math.random() * H : -20 - Math.random() * 80, z,
      landY: z < 0.55 ? 420 + (z - 0.25) * 60 : 430 + (z - 0.55) * 240 };
  }

  let T = 0, flash = 0, nextBolt = 6, wind = 0;

  function drawSky(g) {
    const gr = g.createLinearGradient(0, 0, 0, 400);
    gr.addColorStop(0, rgb(env.skyTop)); gr.addColorStop(1, rgb(env.skyBot));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (env.sunA > 0.01) {
      const sx = env.sunX, sy = env.sunY;
      let r = g.createRadialGradient(sx, sy, 0, sx, sy, 230);
      r.addColorStop(0, rgb(env.sun, 0.55 * env.sunA)); r.addColorStop(0.25, rgb(env.sun, 0.18 * env.sunA)); r.addColorStop(1, rgb(env.sun, 0));
      g.fillStyle = r; g.fillRect(0, 0, W, H);
      g.fillStyle = rgb(env.sun, env.sunA); g.beginPath(); g.arc(sx, sy, 17, 0, TAU); g.fill();
    }
    // 云
    for (const cl of clouds) {
      cl.x += cl.sp * (1 + env.rain * 2) * dtG; if (cl.x - cl.w > W + 40) cl.x = -cl.w - 40;
      for (const [px, py, pr] of cl.puffs) {
        const cx = cl.x + px * cl.w, cy = cl.y + py * cl.w * 0.5, rr = pr * cl.w * (1 + env.rain * 0.5);
        const rg = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
        rg.addColorStop(0, rgb(env.cloud, 0.32 * env.cloudA)); rg.addColorStop(1, rgb(env.cloud, 0));
        g.fillStyle = rg; g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
      }
    }
  }
  const cam = () => Math.sin(T * 0.05) * 10;
  function drawMountains(g) {
    MOUNT.forEach((m, i) => {
      const col = [env.m0, env.m1, env.m2, env.m3][i];
      const top = m.base - m.amp;
      const off = cam() * m.par * 10;
      g.beginPath(); g.moveTo(-20, H);
      const pts = [];
      for (let x = -20; x <= W + 20; x += 3) { const y = m.base - m.amp * ridge((x + off) * m.f + m.seed); pts.push([x, y]); g.lineTo(x, y); }
      g.lineTo(W + 20, H); g.closePath();
      const gr = g.createLinearGradient(0, top, 0, m.base + 34);
      gr.addColorStop(0, rgb(col)); gr.addColorStop(0.55, rgb(mix(col, env.fog, 0.45))); gr.addColorStop(1, rgb(env.fog));
      g.fillStyle = gr; g.fill();
      // 皴笔：山脊一道淡墨
      g.strokeStyle = rgb(mix(col, [20, 20, 28], 0.35), 0.35); g.lineWidth = 1.1;
      g.beginPath(); pts.forEach(([x, y], n) => (n ? g.lineTo(x, y + 0.6) : g.moveTo(x, y + 0.6))); g.stroke();
      if (i === 1) drawPagoda(g, 150 - off * 0.2, m.base - m.amp * ridge((150 + off) * m.f + m.seed), col);
      // 雾带
      if (i < 3) {
        const my = m.base + 8, mx = ((T * (6 + i * 3) + i * 140) % (W + 400)) - 200;
        const rg = g.createRadialGradient(mx, my, 0, mx, my, 220);
        rg.addColorStop(0, rgb(env.fog, 0.55)); rg.addColorStop(1, rgb(env.fog, 0));
        g.save(); g.translate(0, my); g.scale(1, 0.16); g.translate(0, -my);
        g.fillStyle = rg; g.fillRect(mx - 220, my - 220, 440, 440); g.restore();
      }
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
    // 马头墙
    g.fillStyle = rgb(roof);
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
    // 窗
    const nwin = Math.max(1, Math.floor(w / 22));
    for (let i = 0; i < nwin; i++) {
      const wx = x + (w / (nwin + 1)) * (i + 1) - 3;
      g.fillStyle = lit > 0.05 ? rgb(mix(roof, [255, 190, 110], lit * 0.85)) : rgb(roof, 0.8);
      g.fillRect(wx, y - h * 0.4, 6, 7);
    }
    g.fillStyle = rgb(roof, 0.85); g.fillRect(x + w / 2 - 4, y - 12, 8, 12);
  }
  function drawVillage(g) {
    const gr = g.createLinearGradient(0, 380, 0, 425);
    gr.addColorStop(0, rgb(mix(env.field, env.fog, 0.5))); gr.addColorStop(1, rgb(env.field));
    g.fillStyle = gr; g.fillRect(0, 384, W, 44);
    const off = cam() * 0.35;
    const lit = clamp(env.lamp - 0.2, 0, 1);
    house(g, 10 + off, 404, 58, 34, 0.55, lit);
    house(g, 196 + off, 402, 50, 30, 0.6, lit * 0.6);
    house(g, 60 + off, 414, 66, 44, 0.4, lit);
    house(g, 138 + off, 416, 52, 38, 0.38, lit * 0.8);
  }
  function drawStreet(g) {
    const gr = g.createLinearGradient(0, 422, 0, H);
    gr.addColorStop(0, rgb(mix(env.ground, env.fog, 0.3))); gr.addColorStop(1, rgb(env.ground2));
    g.fillStyle = gr; g.fillRect(0, 422, W, H - 422);
    // 青石板缝
    g.strokeStyle = rgb(mix(env.ground2, [20, 20, 25], 0.35), 0.35); g.lineWidth = 0.8;
    const rows = [430, 441, 455, 473, 497, 528];
    rows.forEach((y, i) => {
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      if (i < rows.length - 1) {
        const hgt = rows[i + 1] - y, wseg = hgt * 3.4;
        for (let x = (i % 2) * wseg * 0.5; x < W; x += wseg) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - hgt * 0.3, y + hgt); g.stroke(); }
      }
    });
    // 湿地面的天光
    if (env.rain > 0.02) {
      const sh = g.createLinearGradient(0, 430, 0, H);
      sh.addColorStop(0, rgb(env.skyBot, 0.35 * env.rain)); sh.addColorStop(1, rgb(env.skyBot, 0.05 * env.rain));
      g.fillStyle = sh; g.fillRect(0, 430, W, H - 430);
    }
  }
  // 店面
  const lanterns = [{ x: 262, y: 218, ph: 0 }, { x: 392, y: 218, ph: 1.7 }];
  function drawShop(g) {
    const fogT = 0.04;
    const wall = mix(env.wall, env.fog, fogT), dark = mix([40, 30, 28], env.fog, 0.05), roof = mix(env.roof, [0, 0, 0], 0.2);
    // 白墙 + 马头墙
    g.fillStyle = rgb(wall); g.fillRect(250, 118, 160, 100);
    const shade = g.createLinearGradient(250, 0, 410, 0);
    shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(1, rgb([0, 0, 0], 0.12));
    g.fillStyle = shade; g.fillRect(250, 118, 160, 100);
    for (let i = 0; i < 3; i++) {
      const xx = 250 + i * 12, yy = 118 - (i + 1) * 13;
      g.fillStyle = rgb(wall); g.fillRect(xx, yy, 13, 118 - yy);
      g.fillStyle = rgb(roof); g.beginPath(); g.moveTo(xx - 4, yy + 1); g.lineTo(xx + 15, yy + 1); g.lineTo(xx + 13, yy - 4); g.lineTo(xx - 1, yy - 4); g.fill();
    }
    g.fillStyle = rgb(wall); g.fillRect(286, 70, 124, 50);
    g.fillStyle = rgb(roof); g.beginPath(); g.moveTo(282, 72); g.lineTo(410, 72); g.lineTo(410, 66); g.lineTo(286, 66); g.fill();
    // 雨水墙痕
    g.fillStyle = rgb([60, 60, 60], 0.07);
    for (let i = 0; i < 9; i++) g.fillRect(292 + i * 13 + (i % 3) * 3, 76, 2 + (i % 2), 40 + (i * 13) % 50);
    // 室内暖光
    g.fillStyle = rgb(dark); g.fillRect(266, 236, 146, 204);
    const lampA = 0.25 + env.lamp * 0.75;
    const ig = g.createRadialGradient(335, 330, 10, 335, 330, 140);
    ig.addColorStop(0, `rgba(255,186,108,${0.85 * lampA})`); ig.addColorStop(0.6, `rgba(170,90,48,${0.45 * lampA})`); ig.addColorStop(1, "rgba(60,30,20,0)");
    g.fillStyle = ig; g.fillRect(266, 236, 146, 204);
    // 货架剪影
    g.fillStyle = rgb([28, 18, 16], 0.85);
    [276, 314].forEach((y) => g.fillRect(280, y, 126, 3));
    [[290, 262, 10, 14], [306, 266, 14, 10], [330, 258, 8, 18], [350, 264, 22, 12], [384, 260, 10, 16],
     [292, 300, 18, 14], [322, 296, 10, 18], [344, 302, 16, 12], [372, 298, 12, 16]].forEach(([x, y, w, h]) => {
      g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, TAU); g.fill(); });
    // 柱 + 檐
    g.fillStyle = rgb(mix([58, 36, 28], env.fog, 0.03)); g.fillRect(258, 222, 10, 218); g.fillRect(404, 222, 8, 218);
    g.fillStyle = rgb(roof);
    g.beginPath(); g.moveTo(236, 226); g.quadraticCurveTo(246, 222, 254, 210); g.lineTo(410, 206); g.lineTo(410, 226); g.closePath(); g.fill();
    g.strokeStyle = rgb(mix(roof, [255, 255, 255], 0.12)); g.lineWidth = 1;
    for (let x = 258; x < 410; x += 7) { g.beginPath(); g.moveTo(x, 210); g.lineTo(x, 224); g.stroke(); }
    g.fillStyle = rgb(mix(roof, [0, 0, 0], 0.3)); g.fillRect(250, 224, 160, 4);
    // 匾
    g.fillStyle = "#17151b"; g.fillRect(286, 236, 104, 26);
    g.strokeStyle = "#b8963e"; g.lineWidth = 1.2; g.strokeRect(289, 239, 98, 20);
    const tg = g.createLinearGradient(0, 240, 0, 258); tg.addColorStop(0, "#f2d98c"); tg.addColorStop(1, "#b88a34");
    g.fillStyle = tg; g.font = '600 14px "Songti SC","STSong","Noto Serif CJK SC",serif'; g.textBaseline = "middle"; g.textAlign = "center";
    "晴雨保险行".split("").forEach((ch, i) => g.fillText(ch, 304 + i * 17, 249.5));
    // 柜台
    const cg = g.createLinearGradient(0, 380, 0, 440);
    cg.addColorStop(0, rgb(mix([120, 74, 48], env.fog, 0.03))); cg.addColorStop(1, rgb([60, 36, 26]));
    g.fillStyle = cg; g.fillRect(266, 384, 146, 56);
    g.fillStyle = rgb([150, 98, 62]); g.fillRect(262, 380, 150, 5);
    g.fillStyle = `rgba(255,200,130,${0.25 * lampA})`; g.fillRect(262, 380, 150, 1.5);
    g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 1;
    for (let x = 290; x < 410; x += 30) { g.beginPath(); g.moveTo(x, 390); g.lineTo(x, 436); g.stroke(); }
    // 柜台上：算盘 + 钱串
    g.fillStyle = "#3a2418"; g.fillRect(300, 371, 40, 9);
    g.fillStyle = "#c9a646"; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(304 + i * 5.3, 375.5, 1.6, 0, TAU); g.fill(); }
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? "#b8913a" : "#d8b65a"; g.beginPath(); g.ellipse(372, 377 - i * 3, 9, 2.6, 0, 0, TAU); g.fill(); }
    // 台阶
    g.fillStyle = rgb(mix(env.ground2, [30, 30, 30], 0.25)); g.fillRect(246, 440, 170, 6);
    g.fillStyle = rgb(mix(env.ground, [255, 255, 255], 0.1), 0.6); g.fillRect(246, 440, 170, 1);
  }
  function drawLanterns(g, glowPass) {
    for (const L of lanterns) {
      const a = 0.07 * Math.sin(T * 1.3 + L.ph) + 0.04 * Math.sin(T * 2.9 + L.ph) + wind * 0.08;
      const len = 26, cx = L.x + Math.sin(a) * len, cy = L.y + Math.cos(a) * len;
      if (glowPass) {
        const ga = 0.18 + env.lamp * 0.6;
        const r = g.createRadialGradient(cx, cy + 6, 0, cx, cy + 6, 70);
        r.addColorStop(0, `rgba(255,170,90,${0.55 * ga})`); r.addColorStop(1, "rgba(255,140,60,0)");
        g.fillStyle = r; g.fillRect(cx - 70, cy - 64, 140, 140);
        if (env.rain > 0.05) { // 地面倒影
          const rr = g.createLinearGradient(0, 440, 0, 530);
          rr.addColorStop(0, `rgba(255,170,90,${0.35 * env.rain * ga})`); rr.addColorStop(1, "rgba(255,170,90,0)");
          g.fillStyle = rr; g.fillRect(cx - 6 + Math.sin(T * 3) * 1.5, 440, 12, 90);
        }
        continue;
      }
      g.strokeStyle = "#1c1816"; g.lineWidth = 1; g.beginPath(); g.moveTo(L.x, L.y); g.lineTo(cx, cy - 4); g.stroke();
      g.save(); g.translate(cx, cy + 7); g.rotate(-a);
      const body = g.createRadialGradient(-2, -2, 1, 0, 0, 13);
      const on = 0.4 + env.lamp * 0.6;
      body.addColorStop(0, `rgb(${255},${150 + 80 * on | 0},${90 + 60 * on | 0})`); body.addColorStop(1, `rgb(${150 + 40 * on | 0},${32},${26})`);
      g.fillStyle = body; g.beginPath(); g.ellipse(0, 0, 10, 12, 0, 0, TAU); g.fill();
      g.strokeStyle = "rgba(90,20,14,0.5)"; g.lineWidth = 0.7;
      for (let i = -1; i <= 1; i++) { g.beginPath(); g.ellipse(0, 0, Math.abs(i) * 6 + 1, 12, 0, 0, TAU); g.stroke(); }
      g.fillStyle = "#211a16"; g.fillRect(-5, -14, 10, 3); g.fillRect(-5, 11, 10, 3);
      g.strokeStyle = "#c9a646"; g.lineWidth = 0.8;
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 1.5, 14); g.lineTo(i * 1.7 + Math.sin(T * 2 + i) * 0.8, 24); g.stroke(); }
      g.restore();
    }
  }
  function drawWillow(g) {
    const col = mix(env.willow, env.fog, 0.12);
    g.strokeStyle = rgb(col, 0.92); g.lineCap = "round";
    // 枝干
    g.lineWidth = 6; g.beginPath(); g.moveTo(-10, 30); g.quadraticCurveTo(50, 10, 120, -6); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(30, 18); g.quadraticCurveTo(70, 26, 150, 14); g.stroke();
    for (const s of willow) {
      g.strokeStyle = rgb(col, 0.92 * s.a);
      g.lineWidth = 0.8; g.beginPath();
      let px = s.x, py = s.y; g.moveTo(px, py);
      const pts = [];
      for (let u = 0; u <= 1.0001; u += 0.08) {
        const sw = (Math.sin(T * 0.9 * s.w + s.ph + u * 2.2) * (4 + wind * 10) + wind * 12) * u * u;
        const x = s.x + sw, y = s.y + u * s.len; pts.push([x, y]); g.lineTo(x, y);
      }
      g.stroke();
      // 叶
      g.lineWidth = 1.7; g.beginPath();
      for (let i = 2; i < pts.length; i++) {
        const [x, y] = pts[i]; const sz = 1 - i / pts.length * 0.4;
        if (i % 2) { g.moveTo(x - 0.5, y - 0.5); g.lineTo(x - 3.2 * sz, y + 3.5 * sz); }
        else { g.moveTo(x + 0.5, y - 0.5); g.lineTo(x + 3.2 * sz, y + 3.8 * sz); }
      }
      g.stroke();
    }
  }
  function drawBirds(g) {
    const a = 1 - env.rain; if (a < 0.05) return;
    const bx = ((T * 16) % (W + 200)) - 100, by = 150 + Math.sin(T * 0.3) * 10;
    g.strokeStyle = rgb(mix(env.m3, [0, 0, 0], 0.4), 0.7 * a); g.lineWidth = 1.2;
    for (const b of birds) {
      const x = bx + b.dx, y = by + b.dy, f = Math.sin(T * 7 + b.ph) * 3;
      g.beginPath(); g.moveTo(x - 5, y - f); g.quadraticCurveTo(x - 2, y - 1, x, y); g.quadraticCurveTo(x + 2, y - 1, x + 5, y - f); g.stroke();
    }
  }
  function drawBeams(g) {
    const a = env.sunA * (1 - env.rain); if (a < 0.02) return;
    g.save(); g.globalCompositeOperation = "screen";
    for (let i = 0; i < 4; i++) {
      const an = 0.5 + i * 0.16 + Math.sin(T * 0.1 + i) * 0.02;
      const len = 560, w0 = 6, w1 = 46 + i * 10;
      const x2 = env.sunX + Math.cos(an) * len, y2 = env.sunY + Math.sin(an) * len;
      const nx = -Math.sin(an), ny = Math.cos(an);
      const gr = g.createLinearGradient(env.sunX, env.sunY, x2, y2);
      gr.addColorStop(0, rgb(env.sun, 0.14 * a)); gr.addColorStop(1, rgb(env.sun, 0));
      g.fillStyle = gr; g.beginPath();
      g.moveTo(env.sunX + nx * w0, env.sunY + ny * w0); g.lineTo(x2 + nx * w1, y2 + ny * w1);
      g.lineTo(x2 - nx * w1, y2 - ny * w1); g.lineTo(env.sunX - nx * w0, env.sunY - ny * w0); g.fill();
    }
    for (const m of motes) {
      const x = m.x + Math.sin(T * 0.3 + m.p) * 12, y = m.y + Math.sin(T * 0.2 + m.p * 2) * 8;
      g.fillStyle = rgb(env.sun, (0.25 + 0.25 * Math.sin(T * 1.5 + m.p)) * a);
      g.beginPath(); g.arc(x, y, m.s, 0, TAU); g.fill();
    }
    g.restore();
  }
  function drawRain(g, dt) {
    const a = env.rain; if (a < 0.02) return;
    const n = Math.floor(drops.length * a);
    g.lineCap = "round";
    for (let i = 0; i < n; i++) {
      const d = drops[i]; const sp = 520 + 520 * d.z;
      d.x += sp * 0.16 * dt; d.y += sp * dt;
      if (d.y > d.landY) {
        if (d.z > 0.5 && Math.random() < 0.7) splashes.push({ x: d.x, y: d.landY, t: 0, z: d.z });
        drops[i] = newDrop(false); continue;
      }
      const l = 8 + 16 * d.z;
      g.strokeStyle = `rgba(225,235,242,${(0.12 + 0.32 * d.z) * a})`; g.lineWidth = 0.5 + d.z * 0.9;
      g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x - l * 0.16, d.y - l); g.stroke();
    }
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i]; s.t += dt; if (s.t > 0.35) { splashes.splice(i, 1); continue; }
      const u = s.t / 0.35, r = 2 + 7 * u * s.z;
      g.strokeStyle = `rgba(225,235,242,${0.45 * (1 - u) * a})`; g.lineWidth = 0.7;
      g.beginPath(); g.ellipse(s.x, s.y, r, r * 0.28, 0, 0, TAU); g.stroke();
    }
  }
  function post(g) {
    // 调色
    g.save(); g.globalCompositeOperation = "soft-light"; g.fillStyle = rgb(env.grade, env.gradeA * 3); g.fillRect(0, 0, W, H); g.restore();
    // 闪电
    if (flash > 0.01) { g.fillStyle = `rgba(235,240,255,${flash * 0.45})`; g.fillRect(0, 0, W, H); }
    // 暗角
    const v = g.createRadialGradient(W / 2, H * 0.48, H * 0.3, W / 2, H * 0.5, H * 0.78);
    v.addColorStop(0, "rgba(10,8,14,0)"); v.addColorStop(1, "rgba(10,8,14,0.55)");
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    // 纸纹
    if (grain) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "overlay"; g.globalAlpha = 0.08; g.fillStyle = grain; g.fillRect(0, 0, cv.width, cv.height); g.restore(); }
  }

  // ---------- 角色 & 演示 ----------
  const farmer = new Fig("farmer", { x: -70 });
  const lady = new Fig("lady", { x: -70, visible: false, s: 0.84 });
  const scholar = new Fig("scholar", { x: 330, y: 432, s: 0.5, fogMix: 0.42, rim: false, dir: -1, faceS: -1 });
  const figs = [scholar, farmer, lady];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  (async function loopMain() {
    await sleep(500);
    for (;;) {
      const who = env.rain > 0.5 ? lady : farmer;
      farmer.visible = who === farmer; lady.visible = who === lady;
      who.x = -70; who.dir = 1; who.faceS = 1;
      await who.walkTo(208);
      await sleep(2600);
      await who.walkTo(-90);
      await sleep(900);
    }
  })();
  (async function loopFar() {
    for (;;) {
      scholar.x = 430; await scholar.walkTo(-40); await sleep(3000);
      await scholar.walkTo(430); await sleep(2500);
    }
  })();

  let dtG = 0, last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; dtG = dt; T += dt;
    stepEnv(dt);
    wind = 0.3 + 0.3 * Math.sin(T * 0.35) + env.rain * 0.6;
    if (env.rain > 0.6) { nextBolt -= dt; if (nextBolt < 0) { flash = 1; nextBolt = 7 + Math.random() * 8; } }
    flash *= Math.exp(-dt * 5);
    figs.forEach((f) => f.update(dt));

    const g = ctx; g.setTransform(k, 0, 0, k, 0, 0);
    drawSky(g); drawBeams(g); drawBirds(g); drawMountains(g); drawVillage(g);
    scholar.draw(g);
    drawStreet(g); drawShop(g);
    g.save(); g.globalCompositeOperation = "lighter"; drawLanterns(g, true); g.restore();
    drawLanterns(g, false);
    farmer.draw(g); lady.draw(g);
    drawRain(g, dt); drawWillow(g); post(g);
    requestAnimationFrame(frame);
  }

  // ---------- 控件 ----------
  document.querySelectorAll(".bar button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".bar button").forEach((x) => x.classList.toggle("on", x === b));
    target = toEnv(PAL[b.dataset.k]);
  }));
  window.__ink = { set: (key) => { target = toEnv(PAL[key]); Object.assign(env, JSON.parse(JSON.stringify(target))); } };

  window.addEventListener("resize", resize);
  resize(); requestAnimationFrame(frame);
})();
