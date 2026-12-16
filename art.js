// 晴雨保险行 —— 场景与角色插画（纯 SVG 绘制）
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";

  // ---------- 角色：3/4 侧身 + 骨骼动画 ----------
  // 坐标：脚底中心为原点，面朝 +x，身高约 130
  const LOOKS = {
    farmer:  { robe: "#5b7a8c", trim: "#3d5566", pants: "#3b3a40", skin: "#e2b892", hair: "#2b2420", hat: "straw", prop: "sheaf" },
    bride:   { robe: "#b8392f", trim: "#e0b84f", skin: "#f0cfae", hair: "#1f1a17", hat: "veil", prop: "fan", long: true },
    washer:  { robe: "#7d8f74", trim: "#4d5c47", skin: "#e2b892", hair: "#2b2420", hat: "scarf", prop: "basket", long: true },
    melon:   { robe: "#4f6d4a", trim: "#334a30", pants: "#2f3a35", skin: "#d39f74", hair: "#221c18", hat: "towel", prop: "melon" },
    opera:   { robe: "#6a4c7d", trim: "#c9a646", skin: "#efcfb0", hair: "#1f1a17", hat: "opera", prop: "fanOpen", long: true },
    kite:    { robe: "#3f7f88", trim: "#2b5a61", pants: "#33363d", skin: "#ecc8a2", hair: "#2b2420", hat: "cap", prop: "kite" },
    mason:   { robe: "#8a6a4f", trim: "#5e4733", pants: "#3d3530", skin: "#cf9b72", hair: "#221c18", hat: "band", prop: "brick" },
    scholar: { robe: "#3c4f6b", trim: "#e8e1d2", skin: "#efd2b4", hair: "#1a1716", hat: "scholar", prop: "scroll", long: true },
    elder:   { robe: "#7a3b33", trim: "#c9a646", skin: "#ddb28c", hair: "#d8d4cc", hat: "elder", prop: "lantern", long: true, beard: true },
    gambler: { robe: "#2f2b3a", trim: "#c9a646", skin: "#e8c7a4", hair: "#1a1716", hat: "tophat", prop: "dice", long: true, boss: true, mustache: true },
    tiny:    { robe: "#c9a0a8", trim: "#8f6770", skin: "#f1d3b8", hair: "#2b2420", hat: "bun", prop: "parasol", long: true, shades: true, boss: true },
    allin:   { robe: "#8c6a1f", trim: "#5e4612", pants: "#3a2c12", skin: "#e2b68c", hair: "#221c18", hat: "melonhat", prop: "moneybag", fat: true, boss: true },
  };

  function mk(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function el(tag, attrs, parent) { return mk(tag, attrs, parent); }
  const shade = (hex, f) => {
    const n = parseInt(hex.slice(1), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
    return `rgb(${c.join(",")})`;
  };

  // 头饰与头发（头部局部坐标：头心 0,0，半径 10.5，面朝 +x）
  function hairAndHat(L) {
    const H = L.hair;
    const baseHair = `<path d="M-10.5 3 Q-12.5 -11 1 -11.8 Q10 -11.5 11 -4 Q5 -8.5 -1 -6.5 Q-5.5 -3 -6.5 5 Z" fill="${H}"/>`;
    switch (L.hat) {
      case "straw": return `<path d="M-6 -6 Q0 -10 8 -7" fill="${H}"/><path d="M-21 -3 L1 -20 L23 -4 Q1 -8 -21 -3 Z" fill="#d8b56a" stroke="#a9873f" stroke-width=".8"/><path d="M-9 -9.5 L12 -10" stroke="#a9873f" stroke-width="1"/>`;
      case "veil": return `${baseHair}<path d="M-12 4 Q-14 -14 2 -13 Q11 -12.5 12 -5 L6 -6.5 Q-3 -6 -6 6 L-9 34 L-17 30 Z" fill="#a8302a" opacity=".95"/><circle cx="4" cy="-12" r="2.4" fill="#e0b84f"/><path d="M6 -10 L8 -3" stroke="#e0b84f" stroke-width="1"/>`;
      case "scarf": return `<path d="M-11 4 Q-12 -13 2 -12.5 Q11 -12 11.5 -4 Q2 -8 -5 -4 Q-8 0 -8 5 Z" fill="#a6b59a"/><path d="M-11 2 L-16 9 L-12 10 Z" fill="#a6b59a"/>`;
      case "towel": return `${baseHair}<path d="M-10 -5 Q1 -10 11 -5 L11 -2 Q1 -7 -10 -2 Z" fill="#e8e1d2"/>`;
      case "opera": return `${baseHair}<path d="M-9 -7 Q0 -19 10 -8 Z" fill="#c9a646"/><circle cx="1" cy="-15" r="2.2" fill="#b8392f"/><path d="M-8 -8 Q-16 -14 -20 -6" stroke="#c9a646" stroke-width="1.5" fill="none"/>`;
      case "cap": return `${baseHair}<path d="M-10 -4 Q-9 -14 3 -13.5 Q11 -12.5 11 -5 Z" fill="#2b5a61"/><path d="M9 -6 L17 -5 Q12 -3 9 -4 Z" fill="#2b5a61"/>`;
      case "band": return `${baseHair}<path d="M-10.5 -4 Q1 -9 11 -4" stroke="#b8392f" stroke-width="2.4" fill="none"/><path d="M-10 -4 L-15 2" stroke="#b8392f" stroke-width="1.6"/>`;
      case "scholar": return `${baseHair}<rect x="-8" y="-20" width="17" height="12" rx="1.5" fill="#1f2633"/><path d="M-8 -14 Q-16 -10 -18 -1" stroke="#1f2633" stroke-width="2.2" fill="none"/>`;
      case "elder": return `<path d="M-10.5 3 Q-12 -6 -9 -8 L-6 4 Z" fill="${H}"/><path d="M-10 -5 Q-8 -14 2 -13.5 Q10 -13 10.5 -5 Z" fill="#2c2a2f"/><circle cx="1" cy="-14" r="1.8" fill="#b8392f"/>`;
      case "tophat": return `${baseHair}<rect x="-8.5" y="-27" width="16" height="17" rx="1" fill="#1c1a24"/><path d="M-14 -10 Q0 -13 15 -10 L15 -8.5 Q0 -11 -14 -8.5 Z" fill="#1c1a24"/><rect x="-8.5" y="-13.5" width="16" height="3" fill="#c9a646"/>`;
      case "bun": return `${baseHair}<circle cx="-9" cy="-8" r="5" fill="${H}"/><path d="M-14 -12 L-3 -4" stroke="#c9a646" stroke-width="1.2"/>`;
      case "melonhat": return `${baseHair}<path d="M-10 -5 Q-9 -15 2 -14.5 Q11 -14 11 -5 Z" fill="#3a2c12"/><path d="M-13 -5 L14 -5" stroke="#3a2c12" stroke-width="2" stroke-linecap="round"/>`;
    }
    return baseHair;
  }

  // 手里的道具（手心为原点；手臂自然下垂时 +y 向下）
  function propSVG(p) {
    switch (p) {
      case "sheaf": return `<g transform="rotate(-160)"><path d="M0 -2 L-4 24 M0 -2 L0 27 M0 -2 L4 24 M0 -2 L-7 20 M0 -2 L7 20" stroke="#c9a646" stroke-width="1.8" stroke-linecap="round"/><rect x="-3.5" y="2" width="7" height="3" fill="#8a6a2f"/></g>`;
      case "fan": return `<g transform="rotate(-140)"><path d="M0 0 L-6 16 A17 17 0 0 0 7 16 Z" fill="#e0b84f"/></g>`;
      case "basket": return `<path d="M-6 0 Q0 -3 6 0" stroke="#7e6430" stroke-width="1.5" fill="none"/><path d="M-11 2 L11 2 L8 14 L-8 14 Z" fill="#a9873f" stroke="#7e6430" stroke-width=".8"/><path d="M-9 7 L9 7" stroke="#7e6430" stroke-width=".7"/>`;
      case "melon": return `<ellipse cx="3" cy="5" rx="10" ry="8.5" fill="#3f6b36"/><path d="M-5 2 Q3 -1 11 2 M-6 7 Q3 4 12 7" stroke="#9cc17a" stroke-width="1.2" fill="none"/>`;
      case "fanOpen": return `<g transform="rotate(-150)"><path d="M0 0 L-12 20 A23 23 0 0 0 12 20 Z" fill="#e8dcc0" stroke="#6a4c7d" stroke-width=".8"/><path d="M0 0 L-6 22 M0 0 L0 23 M0 0 L6 22" stroke="#6a4c7d" stroke-width=".5"/></g>`;
      case "kite": return `<path d="M0 0 Q10 -30 20 -66" stroke="#555" stroke-width=".7" fill="none"/><g transform="translate(20,-74)"><path d="M0 -10 L8 0 L0 10 L-8 0 Z" fill="#b8392f"/><path d="M0 -10 L0 10 M-8 0 L8 0" stroke="#7e211b" stroke-width=".8"/></g>`;
      case "brick": return `<rect x="-8" y="-3" width="16" height="9" fill="#a4553b" stroke="#6e3624" stroke-width=".8"/>`;
      case "scroll": return `<g transform="rotate(-120)"><rect x="-2.5" y="-2" width="5" height="22" fill="#e8dcc0"/><rect x="-4" y="-3.5" width="8" height="2.5" fill="#8a6a2f"/><rect x="-4" y="19" width="8" height="2.5" fill="#8a6a2f"/></g>`;
      case "lantern": return `<path d="M0 0 L0 8" stroke="#333" stroke-width=".8"/><ellipse cy="17" rx="7.5" ry="9" fill="#c9443a"/><rect x="-4" y="7" width="8" height="2.5" fill="#c9a646"/><rect x="-4" y="25" width="8" height="2.5" fill="#c9a646"/><path d="M0 27 L0 32" stroke="#c9a646"/>`;
      case "dice": return `<g transform="translate(3,-2) rotate(14)"><rect x="-6" y="-6" width="12" height="12" rx="2.5" fill="#f4efe4" stroke="#2f2b3a" stroke-width=".8"/><circle cx="-2.5" cy="-2.5" r="1.2" fill="#b8392f"/><circle cx="2.5" cy="2.5" r="1.2" fill="#2f2b3a"/><circle cx="0" cy="0" r="1.2" fill="#2f2b3a"/></g>`;
      case "parasol": return `<path d="M0 4 L0 -52" stroke="#5c4a3a" stroke-width="1.6"/><path d="M-26 -46 Q0 -72 26 -46 Q13 -50 0 -46 Q-13 -50 -26 -46 Z" fill="#e7c9cf" stroke="#8f6770" stroke-width=".8"/>`;
      case "moneybag": return `<path d="M-2 0 L2 0" stroke="#7e6430" stroke-width="3"/><path d="M-8 2 Q-14 20 0 21 Q14 20 8 2 Z" fill="#c9a646" stroke="#8a6f22" stroke-width=".8"/><text x="0" y="16" font-size="9" text-anchor="middle" fill="#5e4612" font-weight="700">¥</text>`;
    }
    return "";
  }
  // 拿着东西时手肘怎么弯（度）
  const HOLD = { sheaf: -70, fan: -60, fanOpen: -75, kite: -50, brick: -85, scroll: -70, dice: -95, parasol: -110, melon: -95, basket: -15, lantern: -20, moneybag: -10 };

  const RIGS = new Set();

  function createRig(key) {
    const L = LOOKS[key];
    const fat = L.fat ? 3 : 0;
    const g = mk("g", { class: "person" + (L.boss ? " boss" : "") });
    const flip = mk("g", {}, g);
    mk("ellipse", { cx: 0, cy: 0, rx: 17 + fat, ry: 3.5, fill: "#000", opacity: 0.17 }, flip);
    const bob = mk("g", {}, flip);
    const robeDark = shade(L.robe, 0.78);

    // 腿：髋 → 大腿 → 膝 → 小腿 → 脚
    const legColor = L.long ? "#2c2a2f" : L.pants;
    function leg(back) {
      const hip = mk("g", { transform: "translate(0,-60)" }, bob);
      const col = back ? shade(legColor, 0.8) : legColor;
      mk("path", { d: "M-4.5 0 L4.5 0 L3.8 30 L-3.8 30 Z", fill: col }, hip);
      const knee = mk("g", { transform: "translate(0,30)" }, hip);
      mk("path", { d: "M-3.8 0 L3.8 0 L3.2 26 L-3.2 26 Z", fill: col }, knee);
      mk("path", { d: "M-4 25 Q-4 30 0 30 L9 30 Q10 26 4 24 Z", fill: back ? "#151418" : "#1f1d22" }, knee);
      return { hip, knee };
    }
    const legB = leg(true);

    // 后臂
    function arm(front) {
      const sh = mk("g", { transform: `translate(${front ? 3 : -3},-94)` }, bob);
      const c = front ? L.robe : robeDark;
      mk("path", { d: `M-4.5 -1 Q-6 12 -4 22 L4 22 Q5.5 10 4.5 -1 Z`, fill: c }, sh);
      const el = mk("g", { transform: "translate(0,21)" }, sh);
      mk("path", { d: `M-4 0 L-6 18 Q0 21 6 18 L4 0 Z`, fill: c }, el);
      mk("path", { d: `M-6 17 Q0 20.5 6 17`, stroke: L.trim, "stroke-width": 1.6, fill: "none" }, el);
      const hand = mk("g", { transform: "translate(0,21)" }, el);
      mk("circle", { r: 3.3, fill: front ? L.skin : shade(L.skin, 0.88) }, hand);
      return { sh, el, hand };
    }
    const armB = arm(false);
    const legF = leg(false);

    // 身体（衣服）
    const torso = mk("g", {}, bob);
    const robe = mk("path", { fill: L.robe, stroke: shade(L.robe, 0.6), "stroke-width": 0.7 }, torso);
    const robeShade = mk("path", { fill: "#000", opacity: 0.12 }, torso);
    mk("path", { d: `M8 -98 Q2 -88 -6 -76`, stroke: L.trim, "stroke-width": 2.4, fill: "none", "stroke-linecap": "round" }, torso);
    mk("path", { d: `M${-12 - fat} -66 Q0 -63 ${13 + fat} -66 L${13 + fat} -61 Q0 -58 ${-12 - fat} -61 Z`, fill: L.trim }, torso);
    if (!L.long) mk("path", { d: `M-2 -61 L-5 -50`, stroke: L.trim, "stroke-width": 2, fill: "none" }, torso);

    // 头
    const neck = mk("rect", { x: -2, y: -104, width: 7, height: 8, fill: shade(L.skin, 0.9) }, bob);
    const head = mk("g", { transform: "translate(2,-113)" }, bob);
    const headInner = mk("g", {}, head);
    mk("ellipse", { cx: -6.5, cy: 1, rx: 2.4, ry: 3.2, fill: shade(L.skin, 0.92) }, headInner); // 耳
    mk("path", { d: "M-10.5 0 Q-10.5 -11 0 -11 Q10.5 -11 10.8 -1 Q11.2 3 12.2 5 Q11 6.5 10 7 Q8 11 1 11 Q-9.5 10.5 -10.5 0 Z", fill: L.skin }, headInner);
    const eyes = mk("g", {}, headInner);
    mk("ellipse", { cx: 3.2, cy: 0, rx: 1.1, ry: 1.5, fill: "#2b2420" }, eyes);
    mk("ellipse", { cx: 8.2, cy: 0, rx: 1.0, ry: 1.4, fill: "#2b2420" }, eyes);
    const brows = mk("g", {}, headInner);
    const browA = mk("path", { d: "M1.4 -3.6 L5 -4.1", stroke: shade(L.hair, 1), "stroke-width": 1.1, "stroke-linecap": "round" }, brows);
    const browB = mk("path", { d: "M7 -3.9 L9.6 -3.5", stroke: shade(L.hair, 1), "stroke-width": 1, "stroke-linecap": "round" }, brows);
    const mouth = mk("path", { d: "M5 6.3 Q7 6.9 9 6.2", stroke: "#8a4f3a", "stroke-width": 1.1, fill: "none", "stroke-linecap": "round" }, headInner);
    mk("ellipse", { cx: 3.5, cy: 4, rx: 2.4, ry: 1.3, fill: "#d98a7a", opacity: 0.22 }, headInner);
    if (L.shades) mk("path", { d: "M1 -1.6 L10.5 -1.6 L10 1.6 L1.5 1.6 Z", fill: "#1d1c22" }, headInner);
    if (L.beard) mk("path", { d: "M3 7 Q6 18 10 8 Q7 10 3 7 Z", fill: L.hair }, headInner);
    if (L.mustache) mk("path", { d: "M4 4.8 Q7 3.6 10 4.8 Q7 5.6 4 4.8 Z", fill: L.hair }, headInner);
    headInner.insertAdjacentHTML("beforeend", hairAndHat(L));

    // 前臂（最后画，在身体前面）
    const armF = arm(true);
    armF.hand.insertAdjacentHTML("beforeend", propSVG(L.prop));
    const holdBend = HOLD[L.prop] || -15;

    const rig = {
      key, g, L,
      x: 0, y: 0, s: 1, dir: 1, shownDir: 1,
      phase: 0, amp: 0, walk: null, react: null, t0: performance.now(),
      nextBlink: performance.now() + 1500 + Math.random() * 2500, blinkUntil: 0,
      mood: "calm",
      place(x, y, s) { this.x = x; this.y = y; this.s = s; this.apply(); return this; },
      apply() {
        g.setAttribute("transform", `translate(${this.x.toFixed(2)},${this.y}) scale(${this.s})`);
        flip.setAttribute("transform", `scale(${this.shownDir.toFixed(3)},1)`);
      },
      walkTo(x, ms) {
        RIGS.add(this);
        return new Promise((res) => {
          const from = this.x;
          this.dir = x >= from ? 1 : -1;
          this.walk = { from, to: x, t0: performance.now(), ms, res };
        });
      },
      face(d) { this.dir = d; },
      setMood(m) {
        this.mood = m;
        const M = { calm: "M5 6.3 Q7 6.9 9 6.2", happy: "M4.6 5.6 Q7 8.6 9.6 5.4", angry: "M5 7.4 Q7 6 9 7.2", shock: "M6 6 Q7.2 4.6 8.4 6 Q7.2 8.6 6 6 Z" };
        mouth.setAttribute("d", M[m] || M.calm);
        mouth.setAttribute("fill", m === "shock" ? "#5a2e22" : "none");
        if (m === "angry") { browA.setAttribute("d", "M1.4 -4.6 L5 -3.2"); browB.setAttribute("d", "M7 -3.2 L9.6 -4.3"); }
        else if (m === "shock" || m === "happy") { browA.setAttribute("d", "M1.4 -5 L5 -5.4"); browB.setAttribute("d", "M7 -5.2 L9.6 -4.8"); }
        else { browA.setAttribute("d", "M1.4 -3.6 L5 -4.1"); browB.setAttribute("d", "M7 -3.9 L9.6 -3.5"); }
        this.react = { m, t0: performance.now() };
        RIGS.add(this);
      },
      remove() { RIGS.delete(this); g.remove(); },
      tick(t) {
        // 行走：缓入缓出，步伐与位移同步，脚不打滑
        let moving = false;
        if (this.walk) {
          const w = this.walk;
          const k = Math.min(1, (t - w.t0) / w.ms);
          const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          const nx = w.from + (w.to - w.from) * e;
          this.phase += (Math.abs(nx - this.x) / 46) * Math.PI * 2;
          this.x = nx;
          moving = true;
          if (k >= 1) { this.walk = null; w.res(); }
        }
        this.amp += ((moving ? 1 : 0) - this.amp) * 0.18;
        if (!moving && this.amp < 0.02) { this.amp = 0; this.phase = 0; }
        // 转身：快速压扁再展开
        this.shownDir += (this.dir - this.shownDir) * 0.28;
        if (Math.abs(this.dir - this.shownDir) < 0.01) this.shownDir = this.dir;

        const A = this.amp, ph = this.phase, sp = Math.sin(ph), cp = Math.cos(ph);
        const breath = Math.sin((t - this.t0) / 1700 * Math.PI * 2);
        let bodyY = -2.2 * A * (1 - Math.abs(sp)) + (1 - A) * breath * 0.5;
        let headRot = 0, lean = 0;
        if (this.react) {
          const k = (t - this.react.t0) / 1000;
          if (this.react.m === "happy" && k < 0.9) headRot = 9 * Math.sin(k * Math.PI * 4) * (1 - k / 0.9);
          if (this.react.m === "angry" && k < 1) { headRot = 7 * Math.sin(k * Math.PI * 8) * (1 - k); lean = -3 * Math.sin(Math.min(1, k * 3) * Math.PI / 2); }
          if (this.react.m === "shock" && k < 0.5) bodyY -= 5 * Math.sin(k * 2 * Math.PI);
          if (this.react.m === "angry" && k >= 1) lean = -3;
        }
        bob.setAttribute("transform", `translate(0,${bodyY.toFixed(2)}) rotate(${(lean + A * 2).toFixed(2)},0,-60)`);

        const legSwing = 24 * A;
        legF.hip.setAttribute("transform", `translate(0,-60) rotate(${(-legSwing * sp).toFixed(2)})`);
        legB.hip.setAttribute("transform", `translate(0,-60) rotate(${(legSwing * sp).toFixed(2)})`);
        legF.knee.setAttribute("transform", `translate(0,30) rotate(${(34 * A * Math.max(0, cp)).toFixed(2)})`);
        legB.knee.setAttribute("transform", `translate(0,30) rotate(${(34 * A * Math.max(0, -cp)).toFixed(2)})`);

        const armSwing = 22 * A;
        const idleSway = (1 - A) * breath * 1.5;
        armF.sh.setAttribute("transform", `translate(3,-94) rotate(${(armSwing * sp * (holdBend < -40 ? 0.35 : 1) - 6 + idleSway).toFixed(2)})`);
        armF.el.setAttribute("transform", `translate(0,21) rotate(${(holdBend - 8 * A).toFixed(2)})`);
        armF.hand.setAttribute("transform", `translate(0,21) rotate(${(-holdBend * 0.85).toFixed(2)})`);
        armB.sh.setAttribute("transform", `translate(-3,-94) rotate(${(-armSwing * sp + 4 - idleSway).toFixed(2)})`);
        armB.el.setAttribute("transform", `translate(0,21) rotate(${(-12 - 10 * A * Math.max(0, sp)).toFixed(2)})`);

        // 长袍下摆随步子摆动
        const sway = 3.2 * A * sp, f = fat;
        const hem = L.long ? -5 : -46, hw = L.long ? 15 + f : 14 + f;
        robe.setAttribute("d",
          `M${-10 - f} -97 Q0 -101 ${11 + f} -97 Q${15 + f} -80 ${13 + f} -66 ` +
          `L${hw + 1 + sway} ${hem} Q${sway} ${hem + 3} ${-hw + sway} ${hem} L${-12 - f} -66 Q${-14 - f} -82 ${-10 - f} -97 Z`);
        robeShade.setAttribute("d", `M${-10 - f} -97 Q${-14 - f} -82 ${-12 - f} -66 L${-hw + sway} ${hem} L${-hw + 6 + sway} ${hem} L${-6 - f} -66 Q${-8 - f} -84 ${-6 - f} -97 Z`);

        // 头：随步子轻点，表情反应
        head.setAttribute("transform", `translate(2,-113) rotate(${(headRot + A * 1.5 * sp).toFixed(2)},0,8)`);
        // 眨眼
        if (t > this.nextBlink) { this.blinkUntil = t + 130; this.nextBlink = t + 2200 + Math.random() * 3000; }
        const squint = this.mood === "happy" && this.react && t - this.react.t0 < 1400 ? 0.45 : 1;
        eyes.setAttribute("transform", `translate(0,0) scale(1,${t < this.blinkUntil ? 0.12 : squint})`);
        this.apply();
      },
    };
    rig.setMood("calm");
    rig.tick(performance.now());
    RIGS.add(rig);
    return rig;
  }

  // 全局动画循环
  (function loop() {
    const t = performance.now();
    RIGS.forEach((r) => {
      if (r.g.isConnected) r.tick(t);
      else if (r.walk) { const w = r.walk; r.walk = null; RIGS.delete(r); w.res(); }
    });
    requestAnimationFrame(loop);
  })();

  // 静态立绘（图鉴、分店用）
  function personSVG(key) {
    const r = createRig(key);
    RIGS.delete(r);
    return r.g.outerHTML;
  }
  function setMood() {}

  // ---------- 场景 ----------
  function sceneSVG() {
    // 背景：远山、梯田、徽派村落、保险行
    let houses = "";
    const hs = [[30, 168, 1], [78, 172, .8], [120, 166, 1.1], [168, 174, .7], [210, 170, .9]];
    hs.forEach(([x, y, s]) => {
      houses += `<g transform="translate(${x},${y}) scale(${s})">
        <rect x="-16" y="-22" width="32" height="22" fill="#f1ede4"/>
        <path d="M-20 -22 L0 -34 L20 -22 Z" fill="#3a3d46"/>
        <rect x="-20" y="-24" width="6" height="10" fill="#f1ede4"/><path d="M-21 -24 L-13 -24 L-17 -28 Z" fill="#3a3d46"/>
        <rect x="14" y="-24" width="6" height="10" fill="#f1ede4"/><path d="M13 -24 L21 -24 L17 -28 Z" fill="#3a3d46"/>
        <rect x="-4" y="-12" width="8" height="12" fill="#5a4a3c"/>
        <rect x="-12" y="-17" width="5" height="5" fill="#5a4a3c"/><rect x="7" y="-17" width="5" height="5" fill="#5a4a3c"/>
      </g>`;
    });
    return `
    <svg id="scene" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="村口的晴雨保险行">
      <defs>
        <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1">
          <stop id="sky0" offset="0" stop-color="#9cc3d9"/><stop id="sky1" offset="1" stop-color="#e8eef0"/>
        </linearGradient>
        <radialGradient id="sunG"><stop offset="0" stop-color="#fff6d6"/><stop offset=".45" stop-color="#ffe7a3"/><stop offset="1" stop-color="#ffe7a3" stop-opacity="0"/></radialGradient>
        <linearGradient id="woodG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a5236"/><stop offset="1" stop-color="#5a3a26"/></linearGradient>
        <filter id="soft"><feGaussianBlur stdDeviation="1.2"/></filter>
      </defs>
      <rect width="400" height="300" fill="url(#skyG)"/>
      <g id="sun" transform="translate(320,60)"><circle r="46" fill="url(#sunG)"/><circle r="16" fill="#fff3c4"/></g>
      <g id="clouds"></g>
      <path d="M0 150 L40 112 L72 128 L110 92 L150 124 L190 100 L236 130 L280 96 L330 126 L370 104 L400 120 L400 300 L0 300 Z" fill="#a9b8c0" opacity=".75"/>
      <path d="M0 166 Q60 132 120 152 T240 146 T400 150 L400 300 L0 300 Z" fill="#8fa596"/>
      <path d="M0 178 Q80 160 160 176 T320 172 T400 176 L400 300 L0 300 Z" fill="#7d9a7c"/>
      <g opacity=".55" stroke="#6b8a68" stroke-width="1" fill="none">
        <path d="M0 186 Q100 172 200 186 T400 184"/><path d="M0 194 Q100 182 200 194 T400 192"/>
      </g>
      ${houses}
      <g id="festival" opacity="0">
        <path d="M0 120 Q120 150 250 124" stroke="#3a3d46" stroke-width="1" fill="none"/>
        ${[20, 60, 100, 140, 180, 220].map((x, i) => `<g transform="translate(${x},${128 + Math.sin(i) * 4 + (i < 3 ? i * 4 : 12 - (i - 3) * 3)})"><ellipse rx="5" ry="6" fill="#c9443a"/><rect x="-3" y="-7" width="6" height="2" fill="#c9a646"/></g>`).join("")}
      </g>
      <!-- 石板路 -->
      <path d="M0 214 L400 206 L400 300 L0 300 Z" fill="#b9b2a4"/>
      <g stroke="#a39b8b" stroke-width="1" opacity=".7">
        <path d="M0 236 L400 228"/><path d="M0 262 L400 254"/>
        ${[30, 90, 150, 210, 270, 330, 390].map((x) => `<path d="M${x} 212 L${x - 8} 300"/>`).join("")}
      </g>
      <g id="puddles" opacity="0">
        <ellipse cx="70" cy="250" rx="34" ry="5" fill="#7d93a6" opacity=".6"/><ellipse cx="210" cy="270" rx="44" ry="6" fill="#7d93a6" opacity=".6"/>
      </g>
      <!-- 保险行 -->
      <g id="shop" transform="translate(214,58)">
        <rect x="0" y="40" width="150" height="120" fill="#f1ede4"/>
        <path d="M-12 44 L22 14 L128 14 L162 44 Z" fill="#3a3d46"/>
        <path d="M-14 44 Q-18 38 -22 40 L-12 44 Z M164 44 Q168 38 172 40 L162 44 Z" fill="#3a3d46"/>
        <rect x="-8" y="42" width="166" height="5" fill="#2c2f37"/>
        <rect x="18" y="0" width="16" height="20" fill="#f1ede4"/><path d="M14 0 L38 0 L26 -8 Z" fill="#3a3d46"/>
        <rect x="104" y="0" width="16" height="20" fill="#f1ede4"/><path d="M100 0 L124 0 L112 -8 Z" fill="#3a3d46"/>
        <rect x="12" y="60" width="124" height="100" fill="#4a3426"/>
        <rect x="16" y="64" width="116" height="62" fill="#2a1f19"/>
        <g id="shelf" opacity=".9"><rect x="22" y="96" width="104" height="3" fill="#6b4a33"/>
          <rect x="30" y="80" width="10" height="16" fill="#c9a646"/><rect x="44" y="84" width="14" height="12" fill="#8a6a4f"/><rect x="96" y="82" width="20" height="14" fill="#6a7f8c"/></g>
        <rect x="34" y="50" width="80" height="22" rx="2" fill="#2c2420" stroke="#c9a646" stroke-width="1.5"/>
        <text x="74" y="66" text-anchor="middle" font-size="13" fill="#e9cf7a" font-family="serif" letter-spacing="2">晴雨保险行</text>
        <g transform="translate(6,60)"><g class="lantern-swing"><path d="M0 -12 L0 -2" stroke="#2c2f37"/><ellipse cy="8" rx="8" ry="10" fill="#c9443a"/><rect x="-4" y="-3" width="8" height="2.5" fill="#c9a646"/><rect x="-4" y="16" width="8" height="2.5" fill="#c9a646"/></g></g>
        <path d="M-6 126 L148 126 L156 140 L-14 140 Z" fill="#b8392f" opacity=".9"/>
        <path d="M-14 140 L156 140" stroke="#7e211b" stroke-width="2"/>
      </g>
      <!-- 角色层 -->
      <g id="actors"></g>
      <!-- 前景柜台 -->
      <g id="counter">
        <rect x="-10" y="262" width="420" height="44" fill="url(#woodG)"/>
        <rect x="-10" y="258" width="420" height="6" fill="#8d6243"/>
        <g transform="translate(40,252)"><rect x="0" y="0" width="70" height="10" rx="1" fill="#e9dfc8"/><rect x="0" y="0" width="35" height="10" fill="#e2d6bb"/><path d="M35 0 L35 10" stroke="#a99" stroke-width=".6"/></g>
        <g id="abacus" transform="translate(140,244)">
          <rect x="0" y="0" width="64" height="18" rx="2" fill="none" stroke="#3a2618" stroke-width="2.5"/>
          ${[8, 16, 24, 32, 40, 48, 56].map((x) => `<path d="M${x} 1 L${x} 17" stroke="#3a2618" stroke-width=".8"/><circle cx="${x}" cy="5" r="2.4" fill="#6b3c26"/><circle cx="${x}" cy="12" r="2.4" fill="#6b3c26"/>`).join("")}
          <path d="M0 8 L64 8" stroke="#3a2618" stroke-width="1.2"/>
        </g>
        <g id="coinstack" transform="translate(300,258)"></g>
        <g id="stamp" transform="translate(240,250)"><rect x="-6" y="-14" width="12" height="14" rx="2" fill="#7a5236"/><rect x="-8" y="-2" width="16" height="6" rx="1" fill="#b8392f"/></g>
      </g>
      <g id="fx"></g>
      <rect id="night" width="400" height="300" fill="#0d1424" opacity="0" pointer-events="none"/>
      <rect id="flash" width="400" height="300" fill="#fff" opacity="0" pointer-events="none"/>
    </svg>`;
  }

  // 云：概率越高，云越多越暗
  function drawClouds(p, dark) {
    const g = document.getElementById("clouds");
    g.innerHTML = "";
    const n = 2 + Math.round(p * 7);
    const shade = Math.round(245 - p * 110 - (dark ? 30 : 0));
    const col = `rgb(${shade},${shade + 3},${shade + 8})`;
    for (let i = 0; i < n; i++) {
      const x = (i * 397 / n + (i % 2) * 30) % 420 - 20;
      const y = 22 + (i % 3) * 22 + p * 10;
      const s = 0.7 + ((i * 37) % 10) / 14 + p * 0.4;
      const o = el("g", { transform: `translate(${x},${y}) scale(${s})` }, g);
      const c = el("g", { class: "cloud" }, o);
      c.style.animationDuration = 40 + (i % 4) * 12 + "s";
      c.style.animationDelay = -i * 7 + "s";
      c.style.animationDirection = "alternate";
      c.innerHTML = `<g fill="${col}"><ellipse cx="0" cy="0" rx="26" ry="11"/><ellipse cx="-12" cy="-6" rx="14" ry="11"/><ellipse cx="9" cy="-9" rx="16" ry="13"/></g>`;
    }
  }

  function setSky(p, phase) {
    // phase: day / dusk / rain / sun
    const top = document.getElementById("sky0"), bot = document.getElementById("sky1");
    const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
    const clear = [[156, 195, 217], [232, 238, 240]];
    const grey = [[110, 122, 138], [190, 196, 200]];
    let t = Math.min(1, p * 1.1);
    if (phase === "rain") t = 1.15;
    if (phase === "sun") t = 0;
    const T = Math.min(1, t);
    const c0 = mix(clear[0], grey[0], T), c1 = mix(clear[1], grey[1], T);
    top.setAttribute("stop-color", `rgb(${c0})`);
    bot.setAttribute("stop-color", `rgb(${c1})`);
    document.getElementById("sun").style.opacity = phase === "rain" ? 0 : Math.max(0.1, 1 - p * 1.1);
    drawClouds(phase === "sun" ? 0.05 : phase === "rain" ? 1 : p, phase === "rain");
  }

  function coinStack(cash) {
    const g = document.getElementById("coinstack");
    const n = Math.max(0, Math.min(14, Math.round(cash / 150)));
    let s = "";
    for (let i = 0; i < n; i++) s += `<ellipse cx="${(i % 2) * 1.5}" cy="${-i * 3.2}" rx="11" ry="3.6" fill="${i % 2 ? "#d8b552" : "#c9a646"}" stroke="#8a6f22" stroke-width=".6"/>`;
    g.innerHTML = s;
  }

  // ---------- 雨（Canvas 粒子） ----------
  const Rain = {
    cv: null, ctx: null, drops: [], splashes: [], on: false, raf: 0, intensity: 0,
    init(cv) { this.cv = cv; this.ctx = cv.getContext("2d"); this.resize(); window.addEventListener("resize", () => this.resize()); },
    resize() { const r = this.cv.getBoundingClientRect(); const d = window.devicePixelRatio || 1; this.cv.width = r.width * d; this.cv.height = r.height * d; this.ctx.setTransform(d, 0, 0, d, 0, 0); this.w = r.width; this.h = r.height; },
    start(intensity) {
      this.intensity = intensity; this.on = true; this.resize();
      if (!this.raf) this.loop();
    },
    stop() { this.on = false; },
    loop() {
      const c = this.ctx, w = this.w, h = this.h;
      c.clearRect(0, 0, w, h);
      if (this.on) for (let i = 0; i < 6 * this.intensity; i++) this.drops.push({ x: Math.random() * (w + 60), y: -10, v: 9 + Math.random() * 6, l: 10 + Math.random() * 10 });
      c.strokeStyle = "rgba(220,230,245,.55)"; c.lineWidth = 1.1;
      c.beginPath();
      this.drops = this.drops.filter((d) => {
        d.x -= d.v * 0.18; d.y += d.v;
        c.moveTo(d.x, d.y); c.lineTo(d.x + d.l * 0.18, d.y - d.l);
        if (d.y > h * (0.72 + Math.random() * 0.25)) { if (Math.random() < 0.3) this.splashes.push({ x: d.x, y: d.y, r: 1, a: 0.6 }); return false; }
        return true;
      });
      c.stroke();
      this.splashes = this.splashes.filter((s) => {
        s.r += 0.6; s.a -= 0.04;
        c.strokeStyle = `rgba(230,238,250,${s.a})`;
        c.beginPath(); c.ellipse(s.x, s.y, s.r * 2, s.r * 0.6, 0, 0, Math.PI * 2); c.stroke();
        return s.a > 0;
      });
      if (this.on || this.drops.length || this.splashes.length) this.raf = requestAnimationFrame(() => this.loop());
      else { this.raf = 0; c.clearRect(0, 0, w, h); }
    },
  };

  // ---------- 音效（WebAudio 合成，无需素材） ----------
  const Sound = {
    ctx: null, muted: false, rainNode: null,
    ensure() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (this.ctx && this.ctx.state === "suspended") this.ctx.resume(); return this.ctx; },
    tone(f, t, d, type, vol) {
      const c = this.ensure(); if (!c || this.muted) return;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0, c.currentTime + t); g.gain.linearRampToValueAtTime(vol || 0.15, c.currentTime + t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t + d);
      o.connect(g).connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + d + 0.05);
    },
    coin() { this.tone(1568, 0, 0.12, "triangle", 0.12); this.tone(2093, 0.07, 0.18, "triangle", 0.1); },
    stamp() { this.tone(110, 0, 0.12, "sine", 0.3); this.tone(70, 0.01, 0.15, "square", 0.05); },
    no() { this.tone(330, 0, 0.12, "sawtooth", 0.05); this.tone(247, 0.1, 0.18, "sawtooth", 0.05); },
    boss() { this.tone(196, 0, 0.15, "square", 0.05); this.tone(185, 0.12, 0.15, "square", 0.05); this.tone(175, 0.24, 0.3, "square", 0.05); },
    win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, i * 0.11, 0.3, "triangle", 0.1)); },
    pay() { [784, 659, 523].forEach((f, i) => this.tone(f, i * 0.08, 0.12, "triangle", 0.08)); },
    noise(dur, vol, freq) {
      const c = this.ensure(); if (!c || this.muted) return null;
      const len = c.sampleRate * dur, buf = c.createBuffer(1, len, c.sampleRate), data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq;
      const g = c.createGain(); g.gain.value = vol;
      src.connect(f).connect(g).connect(c.destination); src.start();
      return { src, g };
    },
    rain(on) {
      if (on) { this.rainNode = this.noise(4, 0.08, 1800); }
      else if (this.rainNode) { try { this.rainNode.src.stop(); } catch (e) {} this.rainNode = null; }
    },
    thunder() { const n = this.noise(1.6, 0.35, 220); if (n) n.g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.6); },
  };

  window.Art = { LOOKS, createRig, personSVG, setMood, sceneSVG, setSky, coinStack, Rain, Sound, el };
})();
