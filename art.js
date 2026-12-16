// 晴雨保险行 —— 场景与角色插画（纯 SVG 绘制）
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";

  // ---------- 角色 ----------
  // 所有角色都画在 0,0 为脚底中心的坐标里，高约 110
  const LOOKS = {
    farmer:  { robe: "#5b7a8c", trim: "#3d5566", skin: "#e8c39e", hat: "straw", prop: "sheaf" },
    bride:   { robe: "#b8392f", trim: "#7e211b", skin: "#f0cfae", hat: "veil", prop: "fan", skirt: true },
    washer:  { robe: "#7d8f74", trim: "#56664f", skin: "#e5bf98", hat: "scarf", prop: "basket", skirt: true },
    melon:   { robe: "#4f6d4a", trim: "#334a30", skin: "#d9ab80", hat: "towel", prop: "melon" },
    opera:   { robe: "#6a4c7d", trim: "#47315a", skin: "#efcfb0", hat: "opera", prop: "fanOpen" },
    kite:    { robe: "#3f7f88", trim: "#2b5a61", skin: "#ecc8a2", hat: "cap", prop: "kite" },
    mason:   { robe: "#8a6a4f", trim: "#5e4733", skin: "#d6a27a", hat: "band", prop: "brick" },
    scholar: { robe: "#3c4f6b", trim: "#27344a", skin: "#efd2b4", hat: "scholar", prop: "scroll" },
    elder:   { robe: "#7a3b33", trim: "#4f2420", skin: "#e3bd97", hat: "elder", prop: "lantern" },
    // 误区 Boss
    gambler: { robe: "#2f2b3a", trim: "#c9a646", skin: "#e8c7a4", hat: "tophat", prop: "dice", boss: true },
    tiny:    { robe: "#c9a0a8", trim: "#8f6770", skin: "#f1d3b8", hat: "bun", prop: "parasol", skirt: true, shades: true, boss: true },
    allin:   { robe: "#8c6a1f", trim: "#5e4612", skin: "#e2b68c", hat: "melonhat", prop: "moneybag", fat: true, boss: true },
  };

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function hatSVG(h, L) {
    switch (h) {
      case "straw": return `<path d="M-30 -84 L0 -104 L30 -84 Z" fill="#d8b56a" stroke="#a9873f" stroke-width="1.5"/><path d="M-12 -94 L12 -94" stroke="#a9873f" stroke-width="1"/>`;
      case "veil": return `<path d="M-14 -96 Q0 -112 14 -96 L18 -60 Q0 -54 -18 -60 Z" fill="#c9443a" opacity=".92"/><circle cx="0" cy="-100" r="4" fill="#e5c25a"/>`;
      case "scarf": return `<path d="M-14 -90 Q0 -106 14 -90 L15 -82 L-15 -82 Z" fill="#a6b59a"/>`;
      case "towel": return `<rect x="-14" y="-96" width="28" height="6" rx="3" fill="#e8e1d2"/>`;
      case "opera": return `<path d="M-15 -92 Q0 -112 15 -92 Z" fill="#c9a646"/><circle cx="0" cy="-104" r="3.5" fill="#b8392f"/><path d="M-15 -92 L-22 -80 M15 -92 L22 -80" stroke="#c9a646" stroke-width="2"/>`;
      case "cap": return `<path d="M-13 -92 Q0 -104 13 -92 Z" fill="#2b5a61"/>`;
      case "band": return `<rect x="-14" y="-94" width="28" height="4" fill="#b8392f"/>`;
      case "scholar": return `<rect x="-11" y="-106" width="22" height="13" rx="2" fill="#1f2633"/><path d="M-11 -100 L-20 -96 M11 -100 L20 -96" stroke="#1f2633" stroke-width="3" stroke-linecap="round"/>`;
      case "elder": return `<path d="M-13 -93 Q0 -108 13 -93 Z" fill="#2c2a2f"/><circle cx="0" cy="-104" r="3" fill="#b8392f"/>`;
      case "tophat": return `<rect x="-11" y="-118" width="22" height="22" fill="#1c1a24"/><rect x="-18" y="-98" width="36" height="4" rx="2" fill="#1c1a24"/><rect x="-11" y="-102" width="22" height="4" fill="#c9a646"/>`;
      case "bun": return `<circle cx="0" cy="-100" r="7" fill="#2b2420"/><path d="M-6 -104 L8 -110" stroke="#c9a646" stroke-width="2"/>`;
      case "melonhat": return `<path d="M-14 -93 Q0 -110 14 -93 Z" fill="#3a2c12"/><rect x="-17" y="-95" width="34" height="3" rx="1.5" fill="#3a2c12"/>`;
    }
    return "";
  }
  function hairSVG(h) {
    if (h === "straw" || h === "tophat" || h === "veil") return "";
    return `<path d="M-13 -86 Q-14 -100 0 -100 Q14 -100 13 -86 Q8 -94 0 -93 Q-8 -94 -13 -86 Z" fill="#2b2420"/>`;
  }
  function propSVG(p) {
    switch (p) {
      case "sheaf": return `<g transform="translate(22,-48)"><path d="M0 0 L-4 -30 M0 0 L0 -32 M0 0 L4 -30" stroke="#c9a646" stroke-width="2.5"/><rect x="-5" y="-8" width="10" height="4" fill="#8a6a2f"/></g>`;
      case "fan": return `<path d="M20 -52 L34 -66 A18 18 0 0 1 36 -48 Z" fill="#e5c25a" opacity=".9"/>`;
      case "basket": return `<g transform="translate(24,-40)"><path d="M-10 0 L10 0 L7 12 L-7 12 Z" fill="#a9873f"/><path d="M-10 0 Q0 -12 10 0" stroke="#7e6430" fill="none" stroke-width="2"/></g>`;
      case "melon": return `<g transform="translate(24,-38)"><ellipse rx="11" ry="9" fill="#3f6b36"/><path d="M-8 -3 Q0 -6 8 -3 M-9 2 Q0 -1 9 2" stroke="#9cc17a" stroke-width="1.5" fill="none"/></g>`;
      case "fanOpen": return `<path d="M22 -56 L40 -74 A24 24 0 0 1 44 -48 Z" fill="#e8dcc0" stroke="#6a4c7d" stroke-width="1.2"/>`;
      case "kite": return `<g transform="translate(30,-92)"><path d="M0 -14 L10 0 L0 14 L-10 0 Z" fill="#b8392f"/><path d="M0 -14 L0 14 M-10 0 L10 0" stroke="#7e211b" stroke-width="1"/><path d="M0 14 Q-6 30 -10 46" stroke="#555" stroke-width="1" fill="none"/></g>`;
      case "brick": return `<rect x="16" y="-50" width="18" height="10" fill="#a4553b" stroke="#6e3624"/>`;
      case "scroll": return `<g transform="translate(22,-50) rotate(-20)"><rect x="-3" y="-14" width="6" height="28" fill="#e8dcc0"/><rect x="-5" y="-16" width="10" height="3" fill="#8a6a2f"/><rect x="-5" y="13" width="10" height="3" fill="#8a6a2f"/></g>`;
      case "lantern": return `<g transform="translate(26,-56)"><path d="M0 -14 L0 -6" stroke="#333" stroke-width="1"/><ellipse cy="4" rx="9" ry="11" fill="#c9443a"/><rect x="-5" y="-7" width="10" height="3" fill="#c9a646"/><rect x="-5" y="14" width="10" height="3" fill="#c9a646"/></g>`;
      case "dice": return `<g transform="translate(26,-54) rotate(14)"><rect x="-8" y="-8" width="16" height="16" rx="3" fill="#f4efe4" stroke="#2f2b3a"/><circle cx="-3.5" cy="-3.5" r="1.6" fill="#b8392f"/><circle cx="3.5" cy="3.5" r="1.6" fill="#2f2b3a"/><circle cx="0" cy="0" r="1.6" fill="#2f2b3a"/></g>`;
      case "parasol": return `<g transform="translate(26,-70)"><path d="M-24 0 Q0 -26 24 0 Z" fill="#e7c9cf" stroke="#8f6770"/><path d="M0 -12 L0 30" stroke="#5c4a3a" stroke-width="2"/></g>`;
      case "moneybag": return `<g transform="translate(30,-36)"><path d="M-10 -12 Q-16 8 0 10 Q16 8 10 -12 Z" fill="#c9a646"/><path d="M-6 -14 L6 -14" stroke="#7e6430" stroke-width="3"/><text x="0" y="3" font-size="10" text-anchor="middle" fill="#5e4612" font-weight="700">¥</text></g>`;
    }
    return "";
  }

  function personSVG(key) {
    const L = LOOKS[key];
    const w = L.fat ? 24 : 17;
    const skirt = L.skirt
      ? `<path d="M-${w} -46 L-${w + 6} -6 L${w + 6} -6 L${w} -46 Z" fill="${L.robe}"/>`
      : `<rect class="leg legL" x="-10" y="-30" width="8" height="28" rx="3" fill="#2c2a2f"/><rect class="leg legR" x="2" y="-30" width="8" height="28" rx="3" fill="#2c2a2f"/>`;
    const shoes = `<rect x="-13" y="-5" width="11" height="5" rx="2.5" fill="#1f1d22"/><rect x="2" y="-5" width="11" height="5" rx="2.5" fill="#1f1d22"/>`;
    const face = `
      <g class="face">
        <circle class="eye" cx="-4.5" cy="-84" r="1.6" fill="#2b2420"/><circle class="eye" cx="4.5" cy="-84" r="1.6" fill="#2b2420"/>
        <path class="mouth" d="M-3.5 -77 Q0 -75 3.5 -77" stroke="#7a4a35" stroke-width="1.4" fill="none" stroke-linecap="round"/>
        <circle cx="-8" cy="-79" r="2.4" fill="#d98a7a" opacity=".35"/><circle cx="8" cy="-79" r="2.4" fill="#d98a7a" opacity=".35"/>
        ${L.shades ? `<rect x="-10" y="-87" width="20" height="5" rx="2.5" fill="#222"/>` : ""}
      </g>`;
    return `
      <g class="person" data-key="${key}">
        <ellipse cx="0" cy="0" rx="${w + 6}" ry="4" fill="#000" opacity=".18"/>
        <g class="body">
          ${skirt}${shoes}
          <path d="M-${w} -72 Q-${w + 2} -40 -${w - 2} -26 L${w - 2} -26 Q${w + 2} -40 ${w} -72 Q0 -78 -${w} -72 Z" fill="${L.robe}"/>
          <path d="M-6 -74 L0 -60 L6 -74" stroke="${L.trim}" stroke-width="3" fill="none"/>
          <rect x="-${w}" y="-46" width="${w * 2}" height="4" fill="${L.trim}"/>
          <path class="arm" d="M-${w} -68 Q-${w + 8} -52 -${w + 3} -40" stroke="${L.robe}" stroke-width="9" fill="none" stroke-linecap="round"/>
          <path class="arm armR" d="M${w} -68 Q${w + 9} -56 ${w + 6} -46" stroke="${L.robe}" stroke-width="9" fill="none" stroke-linecap="round"/>
          <rect x="-4" y="-76" width="8" height="5" fill="${L.skin}"/>
          <circle cx="0" cy="-85" r="13" fill="${L.skin}"/>
          ${hairSVG(L.hat)}
          ${face}
          ${hatSVG(L.hat, L)}
          ${propSVG(L.prop)}
        </g>
      </g>`;
  }

  function setMood(g, mood) {
    const m = g.querySelector(".mouth");
    if (!m) return;
    const d = { calm: "M-3.5 -77 Q0 -75 3.5 -77", happy: "M-4.5 -78 Q0 -73 4.5 -78", angry: "M-4 -75 Q0 -78 4 -75", shock: "M-2 -76 Q0 -79 2 -76 Q0 -73 -2 -76" }[mood];
    m.setAttribute("d", d || "");
    g.classList.toggle("angry", mood === "angry");
  }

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

  window.Art = { LOOKS, personSVG, setMood, sceneSVG, setSky, coinStack, Rain, Sound, el };
})();
