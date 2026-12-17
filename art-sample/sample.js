/* 晴雨保险行 · 画面样片
 * A scripted ~20 s sequence built from cut-out CC0 museum paintings.
 * PixiJS v8 + pixi-filters, everything local (see assets.js, fonts.css).
 * URL params: ?w=clear (clear-weather ending), ?t=12.5 (start at time), ?pause=1 (freeze), ?loop=0
 */
(async () => {
'use strict';
const Q = new URLSearchParams(location.search);
const CLEAR = Q.get('w') === 'clear';
const T0 = parseFloat(Q.get('t') || '0');
const PAUSE = Q.get('pause') === '1';
const LOOP = Q.get('loop') !== '0';
const SPEED = parseFloat(Q.get('speed') || '1');   // <1 slows the game clock (for frame-accurate recording)
document.documentElement.style.setProperty('--ts', String(1 / SPEED));
if (Q.get('ui') === '0') document.body.classList.add('noui');
const DUR = 21;
const F = PIXI.filters;

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
const easeInOut = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const win = (t, a, b, fi = .3, fo = .3) => ss(a, a + fi, t) * (1 - ss(b - fo, b, t));
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hash = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const lerpRGB = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const rgbHex = c => (Math.round(clamp(c[0]) * 255) << 16) | (Math.round(clamp(c[1]) * 255) << 8) | Math.round(clamp(c[2]) * 255);
function keyframes(list, t) {           // list: [[time, {k:v|array}]...]
  if (t <= list[0][0]) return list[0][1];
  for (let i = 0; i < list.length - 1; i++) {
    const [ta, a] = list[i], [tb, b] = list[i + 1];
    if (t <= tb) {
      const u = easeInOut((t - ta) / (tb - ta)), o = {};
      for (const k in a) o[k] = Array.isArray(a[k]) ? lerpRGB(a[k], b[k], u) : lerp(a[k], b[k], u);
      return o;
    }
  }
  return list[list.length - 1][1];
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return PIXI.Texture.from(c);
}
async function loadTex(uri) {
  const img = new Image(); img.src = uri; await img.decode();
  return PIXI.Texture.from(img);
}

// ---------- boot ----------
await document.fonts.load('100px MaShan'); await document.fonts.load('20px Body');
PIXI.TextureSource.defaultOptions.autoGenerateMipmaps = true;
const app = new PIXI.Application();
await app.init({ resizeTo: window, antialias: true, background: 0x15130f,
  resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true, preference: 'webgl' });
document.getElementById('stage').appendChild(app.canvas);
const TX = {};
for (const k in ART.img) TX[k] = await loadTex(ART.img[k]);
const CUT = ART.cut;

// ---------- world ----------
const root = new PIXI.Container();          // receives grading / rain refraction / god rays
app.stage.addChild(root);
const silk = new PIXI.TilingSprite({ texture: TX.silk, width: 10, height: 10 });
root.addChild(silk);
const world = new PIXI.Container();
root.addChild(world);
const glowLayer = new PIXI.Container(); app.stage.addChild(glowLayer);
const layers = {};
function layer(name, p) { const c = new PIXI.Container(); c.p = p; world.addChild(c); layers[name] = c; return c; }
function sprite(name, { x = 0, y = 0, w, h, ax = 0, ay = 0, alpha = 1, tint } = {}) {
  const s = new PIXI.Sprite(TX[name]);
  s.anchor.set(ax, ay);
  const k = w ? w / s.texture.width : h / s.texture.height;
  s.scale.set(k); s.position.set(x, y); s.alpha = alpha;
  if (tint !== undefined) s.tint = tint;
  return s;
}
// vertical gradient texture
const gradTex = (stops, h = 256) => canvasTex(4, h, (g, w, hh) => {
  const gr = g.createLinearGradient(0, 0, 0, hh);
  stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, w, hh);
});
const radialTex = (size, stops) => canvasTex(size, size, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, w, w);
});
const glowTex = radialTex(256, [[0, 'rgba(255,255,255,1)'], [.25, 'rgba(255,255,255,.55)'], [.6, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]);
const softTex = radialTex(256, [[0, 'rgba(255,255,255,1)'], [.7, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]);

// sky: colour wash over silk (multiply) + horizon glow (add)
const sky = layer('sky', 0.02);
const skyWash = new PIXI.Sprite(gradTex([[0, '#fff'], [1, '#fff']])); skyWash.blendMode = 'multiply';
const skyTop = new PIXI.Sprite(gradTex([[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']])); skyTop.blendMode = 'multiply';
const horizon = new PIXI.Sprite(gradTex([[0, 'rgba(255,255,255,0)'], [.62, 'rgba(255,255,255,.85)'], [1, 'rgba(255,255,255,0)']])); horizon.blendMode = 'add';
[skyWash, skyTop, horizon].forEach(s => { s.x = -2000; s.width = 4000; sky.addChild(s); });
skyWash.y = -300; skyWash.height = 1600; skyTop.y = -300; skyTop.height = 900; horizon.y = 120; horizon.height = 560;
const sun = new PIXI.Sprite(softTex); sun.anchor.set(.5); sky.addChild(sun);
const sunHalo = new PIXI.Sprite(glowTex); sunHalo.anchor.set(.5); sunHalo.blendMode = 'add'; sky.addChild(sunHalo);
const moon = new PIXI.Sprite(softTex); moon.anchor.set(.5); moon.tint = 0xe8e2cf; sky.addChild(moon);

// far mountains, ridge, mist
const far = layer('far', 0.12);
const ridge = sprite('ridge', { x: -300, y: 250, w: 1700, alpha: .55 }); far.addChild(ridge);
const mtn = sprite('far_mountains', { x: -1250, y: 150, w: 2100, alpha: .8 }); far.addChild(mtn);
const mtn2 = sprite('far_mountains', { x: 1500, y: 210, w: 1700, alpha: .55 }); mtn2.scale.x *= -1; far.addChild(mtn2);
const mistTex = gradTex([[0, 'rgba(255,255,255,0)'], [.5, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]);
function mist(parent, y, h, a) { const m = new PIXI.Sprite(mistTex); m.tint = 0xeadfc8; m.x = -2500; m.width = 5000; m.y = y; m.height = h; m.alpha = a; m.baseA = a; parent.addChild(m); return m; }
const mists = [];
mists.push(mist(far, 440, 240, .5));

const town = layer('town', 0.3);
const pagoda = sprite('pagoda_town', { x: -1150, y: 236, w: 1250, alpha: .9 }); town.addChild(pagoda);
mists.push(mist(town, 470, 190, .42));
const cloudsBack = new PIXI.Container(); town.addChild(cloudsBack);

const street = layer('street', 0.58);
const st = sprite('street', { x: -640, y: 262, w: 1150, alpha: 1 }); street.addChild(st);
mists.push(mist(street, 640, 150, .28));

// ground: soft ink wash + dry-brush strokes
const ground = layer('ground', 1);
const groundWash = new PIXI.Sprite(gradTex([[0, 'rgba(60,48,36,0)'], [.25, 'rgba(60,48,36,.16)'], [1, 'rgba(40,32,26,.42)']]));
groundWash.x = -2500; groundWash.width = 5000; groundWash.y = 720; groundWash.height = 420; groundWash.blendMode = 'multiply';
ground.addChild(groundWash);
const strokes = new PIXI.Graphics();
{ const r = rng(7);
  for (let i = 0; i < 34; i++) {
    const y = 780 + r() * 230, x = -1400 + r() * 2800, len = 80 + r() * 380;
    strokes.moveTo(x, y).bezierCurveTo(x + len * .3, y - 3, x + len * .7, y + 4, x + len, y + (r() - .5) * 6)
      .stroke({ width: 1.2 + r() * 3.5, color: 0x2a221b, alpha: .08 + r() * .12, cap: 'round' });
  }
}
ground.addChild(strokes);
// wet ground sheen (night rain)
const wet = new PIXI.Sprite(gradTex([[0, 'rgba(255,255,255,0)'], [.15, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,.12)']]));
wet.x = -2500; wet.width = 5000; wet.y = 770; wet.height = 380; wet.blendMode = 'add'; wet.alpha = 0; ground.addChild(wet);
const reflect = new PIXI.Container(); ground.addChild(reflect);
const splashLayer = new PIXI.Container(); ground.addChild(splashLayer);

// dry-brush "flying white": white sheet with transparent streaks, masked by the glyph
const dryTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out'; const r = rng(5);
  for (let i = 0; i < 150; i++) { const y = r() * h, x = r() * w - 200, len = 200 + r() * 600;
    g.strokeStyle = `rgba(0,0,0,${.12 + r() * .45})`; g.lineWidth = .5 + r() * 1.8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len / 2, y + (r() - .5) * 18, x + len, y + (r() - .5) * 26); g.stroke(); }
});
// ---------- stall ----------
const stall = layer('stall', 1);
const STALL_X = -70, GROUND = 800;
function inkPost(x, y0, y1, w) {
  const g = new PIXI.Graphics(); const r = rng(Math.round(x * 13));
  g.rect(x - w / 2, y0, w, y1 - y0).fill({ color: 0x4a3a2c });
  for (let i = 0; i < 9; i++) { const xx = x - w / 2 + r() * w; g.moveTo(xx, y0).lineTo(xx + (r() - .5) * 2, y1).stroke({ width: .8 + r() * 1.5, color: 0x231b14, alpha: .5 }); }
  g.moveTo(x - w / 2, y0).lineTo(x - w / 2, y1).moveTo(x + w / 2, y0).lineTo(x + w / 2, y1).stroke({ width: 2.2, color: 0x1b1510, alpha: .9 });
  return g;
}
const roofW = 470;
const roof = sprite('stall_roof', { x: STALL_X - roofW * .47, y: 236, w: roofW });
const roofH = roof.height;
const postL = inkPost(STALL_X - 175, 380, GROUND - 6, 13), postR = inkPost(STALL_X + 168, 380, GROUND - 6, 13);
// banner (cloth with brush lettering), hung from the left post
const banner = new PIXI.Container();
{ const bw = 54, bh = 212;
  const cloth = new PIXI.Graphics();
  cloth.moveTo(0, 0).lineTo(bw, 0).lineTo(bw, bh - 14).lineTo(bw / 2, bh).lineTo(0, bh - 14).closePath().fill({ color: 0xe9dcc0 });
  cloth.moveTo(0, 0).lineTo(bw, 0).stroke({ width: 3, color: 0x2a2018 });
  const tile = new PIXI.TilingSprite({ texture: TX.silk, width: bw, height: bh }); tile.alpha = .55; tile.blendMode = 'multiply';
  const m = cloth.clone(); tile.mask = m;
  banner.addChild(cloth, tile, m);
  const txt = new PIXI.Text({ resolution: 1.1, text: '晴\n雨\n保\n险', style: { fontFamily: 'MaShan', fontSize: 40, fill: 0x1c1712, lineHeight: 44, align: 'center' } });
  txt.anchor.set(.5, 0); txt.position.set(bw / 2, 12); banner.addChild(txt);
  banner.pivot.set(bw / 2, 0); banner.position.set(STALL_X - 136, 404);
}
// counter: plank texture taken from the painted wall of Itchō's street
const plankFrame = (() => { const c = CUT.street, s = c.scale; return new PIXI.Rectangle((735 - c.trim[0]) * s, (760 - c.trim[1]) * s, 180 * s, 190 * s); })();
const plankTex = new PIXI.Texture({ source: TX.street.source, frame: plankFrame });
const counter = new PIXI.Container();
{ const cw = 400, ch = 186, cx = STALL_X - cw / 2, cy = GROUND - ch;
  const p = new PIXI.Sprite(plankTex); p.position.set(cx, cy); p.width = cw; p.height = ch;
  const shade = new PIXI.Graphics().rect(cx, cy, cw, ch).fill({ color: 0x3b2c20, alpha: .25 });
  const top = new PIXI.Graphics().rect(cx - 12, cy - 12, cw + 24, 14).fill({ color: 0x3a2b1f })
    .moveTo(cx - 12, cy - 12).lineTo(cx + cw + 12, cy - 12).stroke({ width: 2, color: 0x15100c })
    .moveTo(cx - 12, cy + 2).lineTo(cx + cw + 12, cy + 2).stroke({ width: 1.5, color: 0x15100c, alpha: .7 });
  const edge = new PIXI.Graphics().rect(cx, cy, cw, ch).stroke({ width: 2.2, color: 0x17110c, alpha: .9 });
  counter.addChild(p, shade, top, edge);
}
// coin tray on the counter (grows as coins land)
const coinTex = canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(26, 24, 4, 32, 32, 30); gr.addColorStop(0, '#f7dc8c'); gr.addColorStop(.7, '#c8993d'); gr.addColorStop(1, '#7a5a1e');
  g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 29, 0, 7); g.fill();
  g.lineWidth = 3; g.strokeStyle = '#4d3510'; g.stroke();
  g.fillStyle = '#3a2810'; g.fillRect(24, 24, 16, 16);
  g.strokeStyle = 'rgba(255,240,200,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(32, 32, 20, 3.6, 5.2); g.stroke();
});
const pile = new PIXI.Container(); pile.position.set(STALL_X - 120, GROUND - 198);
for (let i = 0; i < 10; i++) { const c = new PIXI.Sprite(coinTex); c.anchor.set(.5); c.width = 26; c.height = 9; c.position.set((i % 4) * 16 - 24 + (i > 3 ? 8 : 0), -Math.floor(i / 4) * 5); c.visible = false; pile.addChild(c); }
// lanterns
function lantern(x, y) {
  const c = new PIXI.Container(); c.position.set(x, y);
  const g = new PIXI.Graphics();
  g.moveTo(0, -26).lineTo(0, 0).stroke({ width: 1.5, color: 0x1a140f });
  g.roundRect(-11, 0, 22, 6, 2).fill(0x1d1713);
  g.ellipse(0, 26, 21, 23).fill(0xb8352a);
  for (const k of [-.6, -.2, .2, .6]) g.ellipse(k * 21, 26, 1.2, 22).fill({ color: 0x6c1c15, alpha: .55 });
  g.ellipse(0, 26, 21, 23).stroke({ width: 1.6, color: 0x3a120d });
  g.roundRect(-10, 46, 20, 6, 2).fill(0x1d1713);
  g.moveTo(0, 52).lineTo(0, 70).stroke({ width: 2, color: 0x8e2a20 });
  const t = new PIXI.Text({ text: '保', style: { fontFamily: 'MaShan', fontSize: 22, fill: 0x22100c } }); t.anchor.set(.5); t.position.set(0, 27);
  const inner = new PIXI.Sprite(glowTex); inner.anchor.set(.5); inner.position.set(0, 26); inner.width = inner.height = 44; inner.tint = 0xffc070; inner.blendMode = 'add'; inner.alpha = 0;
  c.addChild(g, inner, t); c.inner = inner; return c;
}
const lanterns = [lantern(STALL_X - 182, 408), lantern(STALL_X + 175, 408)];
const lanternGlows = lanterns.map(l => { const s = new PIXI.Sprite(glowTex); s.anchor.set(.5); s.tint = 0xff9a45; s.blendMode = 'add'; s.width = s.height = 360; s.position.set(l.x, l.y + 30); s.alpha = 0; return s; });
const pools = lanterns.map(l => { const s = new PIXI.Sprite(glowTex); s.anchor.set(.5); s.tint = 0xffa24f; s.blendMode = 'add'; s.width = 420; s.height = 70; s.position.set(l.x, GROUND + 22); s.alpha = 0; return s; });

// ---------- figures: painted cut-outs on deformable meshes ----------
function figure(name, h, cfg) {
  const tex = TX[name];
  const mesh = new PIXI.MeshPlane({ texture: tex, verticesX: 12, verticesY: 24 });
  const k = h / tex.height;
  mesh.scale.set(k); mesh.pivot.set(tex.width * cfg.footX, tex.height);
  const buf = mesh.geometry.getBuffer('aPosition');
  const base = Float32Array.from(buf.data);
  mesh.fig = { tex, base, buf, w: tex.width, h: tex.height, ...cfg };
  return mesh;
}
// deform: bow (rad), breath (0..1 phase), walk {phase, amt}, flinch
function pose(mesh, { bow = 0, breath = 0, walk = 0, walkAmt = 0, flinch = 0, sway = 0 }) {
  const f = mesh.fig, d = f.buf.data, b = f.base, W = f.w, H = f.h;
  const wy = H * f.waist, wx = W * f.footX;
  const br = Math.sin(breath * Math.PI * 2);
  const ca = Math.cos(bow), sa = Math.sin(bow);
  const step = Math.sin(walk * Math.PI * 2);
  const bob = -Math.abs(Math.cos(walk * Math.PI * 2)) * 10 * walkAmt;
  for (let i = 0; i < d.length; i += 2) {
    let x = b[i], y = b[i + 1];
    const u = y / H;                               // 0 head .. 1 feet
    // breathing: chest swells, shoulders rise slightly
    const chest = Math.exp(-Math.pow((u - f.chest) / .16, 2));
    x += (x - wx) * .012 * br * chest; y -= 2.2 * br * (1 - u) * (u < f.waist ? 1 : 0);
    // sway from the feet up
    x += sway * (1 - u) * 6;
    // bow: rotate upper body about the waist, weight grows toward the head
    if (u < f.waist + .08) {
      const wgt = ss(f.waist + .08, f.waist - .12, u);
      const dx = x - wx, dy = y - wy;
      const rx = wx + dx * ca - dy * sa * f.dir, ry = wy + dx * sa * f.dir + dy * ca;
      x = lerp(x, rx, wgt); y = lerp(y, ry, wgt);
    }
    // walking: hem/legs swing, alternate feet, body bob
    if (walkAmt > 0) {
      const leg = ss(f.legTop, 1, u);
      const side = (b[i] - wx) / W;
      x += step * 16 * leg * walkAmt * (side < 0 ? 1 : -1) * .9 + step * 6 * leg * walkAmt;
      y += bob * (1 - leg * .6) - (side < 0 ? Math.max(0, step) : Math.max(0, -step)) * 10 * leg * leg * walkAmt;
      x += Math.sin(walk * Math.PI * 4) * 2.5 * (1 - u) * walkAmt;   // head nod
    }
    // flinch: shrink & lean back
    if (flinch) { x += (x - wx) * -.03 * flinch - (1 - u) * 14 * flinch * f.dir; y += (1 - u) * 10 * flinch; }
    d[i] = x; d[i + 1] = y;
  }
  f.buf.update();
}
const keeper = figure('keeper', 300, { footX: .48, waist: .62, chest: .38, legTop: .8, dir: 1 });
keeper.position.set(STALL_X + 10, GROUND - 66);
const monk = figure('monk', 405, { footX: .58, waist: .5, chest: .3, legTop: .82, dir: -1 });
// the monk faces left (toward the stall) as painted

// contact shadows
const shadowTex = radialTex(128, [[0, 'rgba(0,0,0,.55)'], [.6, 'rgba(0,0,0,.2)'], [1, 'rgba(0,0,0,0)']]);
const monkShadow = new PIXI.Sprite(shadowTex); monkShadow.anchor.set(.5); monkShadow.width = 230; monkShadow.height = 34;
const stallShadow = new PIXI.Sprite(shadowTex); stallShadow.anchor.set(.5); stallShadow.position.set(STALL_X, GROUND + 4); stallShadow.width = 560; stallShadow.height = 46;
// noren: an indigo cloth over the counter front, with a resist-dyed 保
const noren = new PIXI.Container();
{ const nw = 404, nh = 150, x0 = STALL_X - nw / 2, y0 = GROUND - 186;
  const cloth = new PIXI.Graphics();
  const panels = 3, pw = nw / panels;
  const rr = rng(21);
  for (let i = 0; i < panels; i++) { const a = x0 + i * pw + 2, b = a + pw - 4; cloth.moveTo(a, y0).lineTo(b, y0);
    for (let k = 0; k <= 10; k++) cloth.lineTo(b - (b - a) * k / 10, y0 + nh - rr() * 7 - (k % 2) * 3);
    cloth.closePath().fill({ color: 0x1f2c44 }); }
  const weave = new PIXI.TilingSprite({ texture: TX.silk, width: nw, height: nh }); weave.position.set(x0, y0); weave.blendMode = 'multiply'; weave.alpha = .9; weave.tileScale.set(.5);
  const wm = cloth.clone(); weave.mask = wm;
  const fade = new PIXI.Sprite(gradTex([[0, 'rgba(255,255,255,0)'], [.7, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,.18)']])); fade.position.set(x0, y0); fade.width = nw; fade.height = nh; fade.blendMode = 'add';
  const mark = new PIXI.Text({ resolution: 1.1, text: '保', style: { fontFamily: 'MaShan', fontSize: 104, fill: 0xe6dcc6 } }); mark.anchor.set(.5); mark.position.set(STALL_X, y0 + nh * .52); mark.alpha = .93;
  // ensō: an open brush circle built from overlapping arcs of varying width
  const ring = new PIXI.Graphics(); const er = rng(33), cy = y0 + nh * .5;
  for (let k = 0; k < 26; k++) { const a0 = -1.2 + k * .21, a1 = a0 + .26, wdt = 2 + 6 * Math.sin(k / 25 * Math.PI) ** .7 + er() * 1.5, rad = 60 + er() * 3;
    ring.arc(STALL_X, cy, rad, a0, a1).stroke({ width: wdt, color: 0xe6dcc6, alpha: .55 + er() * .35, cap: 'round' }); }
  // fabric folds
  const foldTex = canvasTex(256, 4, (g, w) => { for (let x = 0; x < w; x++) { const v = .5 + .5 * Math.sin(x / w * Math.PI * 2 * 3) * Math.sin(x / w * Math.PI * 2 * 1.3 + 1);
    g.fillStyle = `rgba(${v > .5 ? '255,255,255' : '0,0,0'},${Math.abs(v - .5) * .5})`; g.fillRect(x, 0, 1, 4); } });
  const folds = new PIXI.Sprite(foldTex); folds.position.set(x0, y0); folds.width = nw; folds.height = nh; folds.alpha = .8;
  const fm = cloth.clone(); folds.mask = fm;
  const rod = new PIXI.Graphics().rect(x0 - 16, y0 - 7, nw + 32, 8).fill(0x2b2018).circle(x0 - 16, y0 - 3, 6).circle(x0 + nw + 16, y0 - 3, 6).fill(0x2b2018);
  const dye = new PIXI.TilingSprite({ texture: dryTex, width: nw, height: nh }); dye.position.set(x0, y0); dye.rotation = 0; dye.tint = 0x3d5378; dye.alpha = .35; dye.tileScale.set(.6, 1.6);
  const dm = cloth.clone(); dye.mask = dm;
  noren.addChild(cloth, weave, wm, dye, dm, folds, fm, fade, ring, mark, rod);
  noren.mark = mark;
}
stall.addChild(stallShadow, postL, postR, keeper, counter, noren, pile, roof, banner, lanterns[0], lanterns[1], monkShadow, monk);
glowLayer.addChild(lanternGlows[0], lanternGlows[1], pools[0], pools[1]);
lanterns.forEach(l => { const g = l.inner; l.removeChild(g); glowLayer.addChild(g); g.lamp = l; g.width = g.height = 64; });

// reflections on the wet ground: mirrored copies sharing textures/geometry
const reflParts = [];
function mirror(src, baseY, alpha = 1) {
  let m;
  if (src instanceof PIXI.MeshPlane) m = new PIXI.Mesh({ geometry: src.geometry, texture: src.texture });
  else if (src instanceof PIXI.Sprite) { m = new PIXI.Sprite(src.texture); m.anchor.copyFrom(src.anchor); }
  else return null;
  m.baseY = baseY; m.src = src; m.k = alpha; reflect.addChild(m); reflParts.push(m); return m;
}
mirror(roof, GROUND); mirror(keeper, GROUND); mirror(monk, GROUND);
const reflCounter = new PIXI.Sprite(plankTex); reflect.addChild(reflCounter);
reflCounter.position.set(STALL_X - 200, GROUND + 2); reflCounter.width = 400; reflCounter.height = 150; reflCounter.alpha = .9;
const reflLamps = lanterns.map(l => { const s = new PIXI.Sprite(glowTex); s.anchor.set(.5); s.tint = 0xff8c3a; s.blendMode = 'add'; s.width = 70; s.height = 160; s.position.set(l.x, 2 * GROUND - l.y - 26); glowLayer.addChild(s); return s; });
const rippleTex = canvasTex(256, 256, (g, w, h) => {
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = 128 + 60 * Math.sin(y * .45 + Math.sin(x * .05) * 2) + 40 * Math.sin(x * .09 + y * .07);
    const i = (y * w + x) * 4; img.data[i] = v; img.data[i + 1] = 128 + 50 * Math.sin(y * .3 + x * .02); img.data[i + 2] = 128; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
});
rippleTex.source.addressMode = 'repeat';
const rippleSprite = new PIXI.Sprite(rippleTex); rippleSprite.renderable = false; app.stage.addChild(rippleSprite);
const rippleF = new PIXI.DisplacementFilter({ sprite: rippleSprite, scale: 9 });
const reflBlur = new PIXI.BlurFilter({ strength: 2.5, quality: 2 });
reflect.filters = [rippleF, reflBlur];
reflect.alpha = 0;

// ---------- foreground: bamboo & willow, out of focus ----------
const fore = layer('fore', 1.45);
const bamboo = sprite('bamboo', { x: -1180, y: -120, h: 1200, alpha: .8 }); bamboo.tint = 0x4d463e;
const bamboo2 = sprite('bamboo', { x: 1260, y: 260, h: 900, alpha: .7 }); bamboo2.scale.x *= -1; bamboo2.tint = 0x4d463e;
const willow = sprite('willow', { x: 520, y: -70, w: 620, alpha: .85 }); willow.tint = 0x5e584c;
fore.addChild(bamboo, willow, bamboo2);
const dof = new F.KawaseBlurFilter({ strength: 2, quality: 4 });
fore.filters = [dof];

// clouds for the storm (painted clouds from Itchō's screen)
const storm = new PIXI.Container(); world.addChildAt(storm, world.getChildIndex(layers.town) + 1); storm.p = .2;
const cloudSprites = [];
{ const r = rng(3);
  for (let i = 0; i < 9; i++) {
    const c = sprite('clouds', { x: 0, y: 0, w: 700 + r() * 700, ax: .5, ay: .5 });
    c.baseX = -1500 + i * 380 + r() * 200; c.baseY = 60 + r() * 300; c.v = 30 + r() * 40; c.tint = 0x2c2a2e;
    if (r() > .5) c.scale.x *= -1;
    storm.addChild(c); cloudSprites.push(c);
  }
}

// ---------- screen-space FX ----------
const fx = new PIXI.Container(); app.stage.addChild(fx);
const streakTex = canvasTex(8, 128, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.7, 'rgba(235,240,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(3, 0, 2, h);
});
const rain = new PIXI.Container(); fx.addChild(rain);
const DROPS = 520, drops = [];
for (let i = 0; i < DROPS; i++) {
  const s = new PIXI.Sprite(streakTex); s.anchor.set(.5); const d = hash(i * 3.1);
  s.depth = d; s.x0 = hash(i * 7.7); s.y0 = hash(i * 1.3); s.sp = 1.0 + d * 1.1;
  s.alpha = .1 + d * .32; s.scale.set(.45 + d * 1.0, .6 + d * 1.4);
  rain.addChild(s); drops.push(s);
}
const sheetTex = canvasTex(512, 64, (g, w, h) => {
  for (let i = 0; i < 40; i++) { const x = hash(i) * w, ww = 6 + hash(i + 9) * 40; const gr = g.createLinearGradient(x, 0, x + ww, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${.15 + hash(i + 3) * .35})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x, 0, ww, h); }
});
sheetTex.source.addressMode = 'repeat';
const sheets = [0, 1, 2].map(i => { const s = new PIXI.TilingSprite({ texture: sheetTex, width: 10, height: 10 }); s.blendMode = 'add'; s.tint = 0xb8c8e0; s.alpha = 0; fx.addChild(s); return s; });
const ringTex = canvasTex(128, 40, (g, w, h) => { g.strokeStyle = 'rgba(230,236,255,.9)'; g.lineWidth = 3; g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 3, h / 2 - 3, 0, 0, 7); g.stroke(); });
const SPL = 70, splashes = [];
for (let i = 0; i < SPL; i++) { const s = new PIXI.Sprite(ringTex); s.anchor.set(.5); s.blendMode = 'add'; s.ph = hash(i * 5.3); s.per = .45 + hash(i * 2.9) * .4; s.alpha = 0; splashLayer.addChild(s); splashes.push(s); }
const bolt = new PIXI.Graphics(); bolt.blendMode = 'add'; fx.addChild(bolt);
const boltGlow = new PIXI.Graphics(); boltGlow.blendMode = 'add'; boltGlow.filters = [new PIXI.BlurFilter({ strength: 14 })]; fx.addChildAt(boltGlow, fx.getChildIndex(bolt));
const flash = new PIXI.Sprite(PIXI.Texture.WHITE); flash.blendMode = 'add'; flash.alpha = 0; flash.tint = 0xcfd8ff; fx.addChild(flash);
const vignette = new PIXI.Sprite(radialTex(512, [[0, 'rgba(0,0,0,0)'], [.62, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.55)']])); fx.addChild(vignette);

// rain refraction: streaky displacement map scrolling down
const refrTex = canvasTex(256, 256, (g, w, h) => {
  const img = g.createImageData(w, h); const r = rng(11);
  const cols = Array.from({ length: w }, () => r());
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = 128 + 90 * (cols[x] - .5) * (0.6 + .4 * Math.sin(y * .03 + cols[x] * 30));
    const i = (y * w + x) * 4; img.data[i] = v; img.data[i + 1] = 128 + 30 * (cols[(x + 7) % w] - .5); img.data[i + 2] = 128; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
});
refrTex.source.addressMode = 'repeat';
const refrSprite = new PIXI.Sprite(refrTex); refrSprite.renderable = false; app.stage.addChild(refrSprite);
const refrF = new PIXI.DisplacementFilter({ sprite: refrSprite, scale: 0 });

// grading, god rays, impact
const grade = new PIXI.ColorMatrixFilter();
const godray = new F.GodrayFilter({ angle: 30, parallel: false, gain: .55, lacunarity: 2.6, alpha: 0, center: { x: 0, y: 0 } });
const shock = new F.ShockwaveFilter({ center: { x: 0, y: 0 }, amplitude: 18, wavelength: 140, speed: 900, brightness: 1.08, radius: -1 });
const bloom = new F.AdvancedBloomFilter({ threshold: .72, bloomScale: .7, brightness: 1, blur: 6, quality: 5 });

// big brush characters (screen space)
const bigWrap = new PIXI.Container(); fx.addChild(bigWrap);
const BIG = CLEAR ? '晴' : '雨';
const bigStyle = (fill) => ({ fontFamily: 'MaShan', fontSize: 300, fill, padding: 40 });
const bigInk = new PIXI.Text({ text: BIG, style: bigStyle(CLEAR ? 0x2a1e14 : 0x9fb6ff) });
bigInk.anchor.set(.5); bigInk.blendMode = CLEAR ? 'normal' : 'add';
const bigBlur = new PIXI.BlurFilter({ strength: 26, quality: 3 }); bigInk.filters = [bigBlur];
const bigChar = new PIXI.Text({ text: BIG, style: bigStyle(0xffffff) }); bigChar.anchor.set(.5);
const bigFill = new PIXI.TilingSprite({ texture: dryTex, width: 10, height: 10 }); bigFill.anchor.set(.5); bigFill.rotation = -.12;
bigFill.tint = CLEAR ? 0x18120d : 0xf3ead8;
const bigMask = new PIXI.Sprite(); bigMask.anchor.set(.5); bigFill.mask = bigMask;
const bigSeal = new PIXI.Container();
{ const g = new PIXI.Graphics().roundRect(-26, -50, 52, 100, 6).fill(0xb3271d).roundRect(-21, -45, 42, 90, 4).stroke({ width: 1.5, color: 0xf3e2cc, alpha: .6 });
  const tx = new PIXI.Text({ text: CLEAR ? '天\n晴' : '夜\n雨', style: { fontFamily: 'MaShan', fontSize: 38, fill: 0xf6e9d6, lineHeight: 42, align: 'center' } }); tx.anchor.set(.5);
  bigSeal.addChild(g, tx); }
bigWrap.addChild(bigInk, bigFill, bigMask, bigSeal);

// coins in flight (world)
const flying = [];
for (let i = 0; i < 9; i++) { const c = new PIXI.Sprite(coinTex); c.anchor.set(.5); c.width = c.height = 22; c.visible = false; stall.addChild(c); flying.push(c); }
const sparkle = []; for (let i = 0; i < 14; i++) { const s = new PIXI.Sprite(glowTex); s.anchor.set(.5); s.blendMode = 'add'; s.tint = 0xffdf8a; s.visible = false; glowLayer.addChild(s); sparkle.push(s); }

// ---------- layout ----------
let W = 0, H = 0, S = 1, portrait = false;
function layout() {
  W = app.screen.width; H = app.screen.height; portrait = W < H;
  S = portrait ? H / 1140 : Math.max(H / 1000, W / 1750);
  silk.width = W; silk.height = H; silk.tileScale.set(Math.max(.6, S * .9));
  flash.width = W; flash.height = H; vignette.width = W; vignette.height = H;
  sheets.forEach((s, i) => { s.width = W * 1.6; s.height = H * 1.6; s.x = -W * .3; s.y = -H * .3; s.rotation = .16 + i * .03; s.tileScale.set(1.6 + i, 18 + i * 6); });
  const fs = portrait ? Math.min(W * .6, H * .32) : Math.min(W * .7, H * .4);
  bigChar.style.fontSize = fs; bigInk.style.fontSize = fs;
  bigFill.width = fs * 1.4; bigFill.height = fs * 1.4; bigFill.tileScale.set(fs / 700);
  if (bigMask.texture && bigMask.texture !== PIXI.Texture.EMPTY) bigMask.texture.destroy(true);
  bigMask.texture = app.renderer.generateTexture({ target: bigChar, resolution: 1 });
  bigSeal.scale.set(fs / 420); bigSeal.position.set(fs * .52, fs * .32);
  root.filterArea = new PIXI.Rectangle(0, 0, W, H);
}
layout(); app.renderer.on('resize', layout);
function toScreen(x, y, p = 1) { return { x: W / 2 + (x - camX * p) * S, y: worldY + y * S }; }

// ---------- DOM UI ----------
const $ = s => document.querySelector(s);
const ui = { hud: $('#hud'), cash: $('#cash'), day: $('#tod'), fc: $('#forecast'), say: $('#say'), card: $('#card'), quote: $('#quote'),
  quoteBar: $('#quote-bar'), stamp: $('#stamp'), cap: $('#caption'), res: $('#result'), title: $('#title') };
const setText = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const show = (el, on) => el.classList.toggle('on', !!on);
if (CLEAR) {
  $('#result').classList.add('clear');
  $('#res-head').textContent = '晴'; $('#res-a').textContent = '保费入库';
  $('#res-amt').textContent = '+96'; $('#res-a0').textContent = '1000'; $('#res-b').textContent = '1096';
  $('#res-note').textContent = '六成的晴天，你赚了这一单。但报价只比期望赔付多 16 文，一场雨就要赔 200。';
}

// ---------- timeline ----------
// 0 dawn · 1.6 customer walks in · 5 bows · 6.4 policy · 9 stamp & coins · 10.6 leaves · 11.8 dusk · 14.2 night · 15.2 reveal
const GRADE = CLEAR ? [
  [0, { c: [1.05, .93, .84], sat: .92, br: .98 }], [3, { c: [1.0, .99, .95], sat: .98, br: 1.03 }], [11.6, { c: [1.0, .99, .95], sat: .98, br: 1.03 }],
  [13.6, { c: [1.12, .84, .64], sat: 1.05, br: .9 }], [15.0, { c: [.5, .6, .86], sat: .5, br: .72 }], [16.2, { c: [.56, .6, .8], sat: .6, br: .74 }],
  [18.0, { c: [1.08, .96, .8], sat: 1.05, br: .98 }], [21, { c: [1.04, .98, .88], sat: 1.0, br: 1.0 }]] : [
  [0, { c: [1.05, .93, .84], sat: .92, br: .98 }], [3, { c: [1.0, .99, .95], sat: .98, br: 1.03 }], [11.6, { c: [1.0, .99, .95], sat: .98, br: 1.03 }],
  [13.6, { c: [1.12, .84, .64], sat: 1.05, br: .9 }], [15.0, { c: [.5, .6, .86], sat: .5, br: .72 }], [21, { c: [.46, .56, .82], sat: .45, br: .68 }]];
const SKY = CLEAR ? [
  [0, { top: [.86, .8, .86], hz: [1, .62, .35], hzA: .5 }], [3, { top: [.98, .96, .92], hz: [1, .9, .7], hzA: .12 }], [11.6, { top: [.98, .96, .92], hz: [1, .9, .7], hzA: .12 }],
  [13.6, { top: [.88, .7, .6], hz: [1, .5, .2], hzA: .55 }], [15, { top: [.35, .38, .55], hz: [.3, .35, .6], hzA: .1 }], [16.2, { top: [.45, .44, .58], hz: [.8, .45, .35], hzA: .3 }],
  [18.2, { top: [.95, .84, .72], hz: [1, .66, .3], hzA: .5 }], [21, { top: [.97, .9, .8], hz: [1, .76, .45], hzA: .35 }]] : [
  [0, { top: [.86, .8, .86], hz: [1, .62, .35], hzA: .5 }], [3, { top: [.98, .96, .92], hz: [1, .9, .7], hzA: .12 }], [11.6, { top: [.98, .96, .92], hz: [1, .9, .7], hzA: .12 }],
  [13.6, { top: [.88, .7, .6], hz: [1, .5, .2], hzA: .55 }], [15, { top: [.3, .32, .45], hz: [.3, .35, .6], hzA: .08 }], [21, { top: [.22, .24, .34], hz: [.3, .35, .6], hzA: .04 }]];
const STRIKES = CLEAR ? [] : [15.25, 17.7, 19.6];
const boltPaths = STRIKES.map((_, k) => {
  const r = rng(100 + k * 17), pts = [[0, 0]]; let x = 0, y = 0;
  while (y < 1) { y += .04 + r() * .05; x += (r() - .5) * .12; pts.push([x, Math.min(1, y)]); }
  const br = []; for (let j = 0; j < 3; j++) { const st = pts[3 + Math.floor(r() * (pts.length - 6))]; let bx = st[0], by = st[1]; const b = [[bx, by]];
    for (let q = 0; q < 5; q++) { by += .04 + r() * .04; bx += (r() > .5 ? 1 : -1) * (.02 + r() * .06); b.push([bx, by]); } br.push(b); }
  return { pts, br, x: [.28, .74, .45][k], len: [.5, .42, .55][k] };
});
function flashAt(t) {
  let f = 0;
  for (const s of STRIKES) { const d = t - s; if (d >= 0 && d < 1.2) f = Math.max(f, Math.exp(-d * 7) * (d < .12 ? (Math.sin(d * 120) > 0 ? 1 : .35) : 1) + (d > .18 && d < .4 ? .55 * Math.exp(-(d - .18) * 10) : 0)); }
  return f;
}

let camX = 0, worldY = 0, last = performance.now(), t = T0, clock = 100 + T0;
const custX0 = tt => tt < 1.6 ? 900 : tt < 5 ? lerp(900, 218, easeOut((tt - 1.6) / 3.4) * .3 + (tt - 1.6) / 3.4 * .7) : tt < 10.8 ? 218 : lerp(218, -1200, clamp((tt - 10.8) / 4.5));
const custX = custX0;
let cashShown = 1000;

app.ticker.add(() => {
  const now = performance.now(); let dt = Math.min((now - last) / 1000 * SPEED, .05); last = now;
  clock += dt;
  if (!PAUSE) { t += dt; if (t > DUR) t = LOOP ? 0 : DUR; }
  const tt = t, time = clock;

  // camera: slow handscroll drift, small push-in for the stamp
  const pushIn = win(tt, 6.2, 11.2, 1, 1.2) * .06 + win(tt, 15, 21, .6, .1) * .04;
  const zoom = 1 + pushIn;
  camX = portrait ? 5 + Math.sin(tt * .22) * 12 + lerp(25, -25, ss(0, 21, tt)) : -250 + Math.sin(tt * .22) * 22 + lerp(60, -40, ss(0, 21, tt));
  const sc = S * zoom, focusY = portrait ? 590 : 560;
  worldY = portrait ? H * .23 - 236 * sc : H * .56 - focusY * sc;
  // keep the bottom edge on the ground
  worldY = Math.min(0 + 60 * sc, Math.max(H - 1050 * sc, worldY));
  world.scale.set(sc); world.position.set(W / 2, worldY);
  for (const k in layers) layers[k].x = -camX * layers[k].p + camX;   // world.x already centres; parallax relative
  world.pivot.x = camX;
  storm.x = -camX * storm.p + camX;
  glowLayer.scale.copyFrom(world.scale); glowLayer.position.copyFrom(world.position); glowLayer.pivot.copyFrom(world.pivot);
  const Sx = (x, y, p = 1) => ({ x: W / 2 + (x - camX * p) * sc, y: worldY + y * sc });

  // time of day
  const g = keyframes(GRADE, tt), sk = keyframes(SKY, tt);
  const lum = (g.c[0] + g.c[1] + g.c[2]) / 3;
  const night = ss(14.2, 15.2, tt) * (CLEAR ? 1 - ss(16.2, 18, tt) : 1);
  const rainAmt = CLEAR ? 0 : ss(15.15, 16.0, tt);
  const fl = flashAt(tt);
  // grade matrix: saturation, channel gains, brightness, lightning
  { const s = g.sat, br = g.br * (1 + fl * .9), c = g.c.map(v => v * (1 - fl * .4) + fl * .4 * 1.1);
    const lr = .299 * (1 - s), lg = .587 * (1 - s), lb = .114 * (1 - s);
    grade.matrix = [
      (lr + s) * c[0] * br, lg * c[0] * br, lb * c[0] * br, 0, 0,
      lr * c[1] * br, (lg + s) * c[1] * br, lb * c[1] * br, 0, 0,
      lr * c[2] * br, lg * c[2] * br, (lb + s) * c[2] * br, 0, 0,
      0, 0, 0, 1, 0];
  }
  skyTop.tint = rgbHex(sk.top); skyWash.tint = rgbHex(lerpRGB([1, 1, 1], sk.top, .35)); horizon.tint = rgbHex(sk.hz); horizon.alpha = sk.hzA;
  silk.tilePosition.x = -camX * .02 * sc;

  // sun: dawn rise on the right, sets at dusk on the left; clear ending rises again
  const dawn = 1 - ss(0, 4, tt), dusk = win(tt, 11.6, 15, 1, .8), sunrise2 = CLEAR ? ss(16, 19.5, tt) : 0;
  let sunX = 420, sunY = lerp(330, 210, ss(0, 6, tt)), sunA = .9 * (1 - ss(5, 9, tt)) + .25;
  if (tt > 11) { sunX = lerp(420, -520, ss(11, 14.5, tt)); sunY = lerp(200, 470, ss(11.5, 14.8, tt)); sunA = .9 * (1 - ss(14, 15, tt)); }
  if (CLEAR && tt > 15.5) { sunX = lerp(360, 300, sunrise2); sunY = lerp(560, 300, easeOut(sunrise2)); sunA = ss(15.6, 16.8, tt); }
  sun.position.set(sunX, sunY); sun.width = sun.height = 92; sun.tint = tt > 11 && !(CLEAR && tt > 15.5) ? 0xd6542e : 0xcf4a32; sun.alpha = sunA * .85;
  sunHalo.position.copyFrom(sun.position); sunHalo.width = sunHalo.height = 520; sunHalo.tint = 0xffb46a; sunHalo.alpha = sunA * (.35 + dawn * .3 + dusk * .3 + sunrise2 * .5);
  moon.position.set(-260, 150); moon.width = moon.height = 64; moon.alpha = night * (CLEAR ? (1 - sunrise2) * .8 : .7 * (1 - ss(15, 16, tt)));

  // god rays at dawn (and the clear-weather sunrise)
  const rayA = Math.max(dawn * .75, sunrise2 * .8) * (1 - night * (CLEAR ? 1 - sunrise2 : 1));
  const sp = Sx(sunX, sunY, sky.p);
  godray.center = { x: sp.x, y: sp.y }; godray.time = time * .25; godray.alpha = rayA; godray.gain = .42;

  // mists breathe and drift; denser at dusk and in rain
  mists.forEach((m, i) => { m.alpha = m.baseA * (1 + .25 * Math.sin(time * .3 + i * 2) + dusk * .4 + rainAmt * .5) * (1 - night * .45); m.tint = rgbHex(lerpRGB([.92, .87, .78], sk.top, .4)); });

  // storm clouds roll in at night
  const cloudAmt = CLEAR ? win(tt, 14, 16.5, 1, 1) * .5 : ss(13.8, 15.4, tt);
  cloudSprites.forEach((c, i) => { c.x = c.baseX + ((time * c.v) % 600) - lerp(500, 0, cloudAmt); c.y = c.baseY + Math.sin(time * .2 + i) * 10 - (1 - cloudAmt) * 120; c.alpha = cloudAmt * .85; });

  // lanterns
  const lit = ss(12.8, 14.2, tt) * (CLEAR ? 1 - ss(17, 19, tt) : 1);
  lanterns.forEach((l, i) => {
    const fli = .88 + .12 * Math.sin(time * 9 + i * 3) * Math.sin(time * 5.3 + i);
    l.rotation = Math.sin(time * 1.3 + i) * .04 + rainAmt * Math.sin(time * 3.1 + i) * .08;
    l.inner.alpha = lit * fli; l.inner.position.set(l.x + Math.sin(l.rotation) * -26, l.y + 26); lanternGlows[i].alpha = lit * .75 * fli; lanternGlows[i].scale.set((1.4 + .12 * fli) * 1.4);
    pools[i].alpha = lit * (.25 + rainAmt * .45) * fli;
    reflLamps[i].alpha = lit * rainAmt * .9 * fli;
  });
  banner.rotation = Math.sin(time * 1.1) * .03 + rainAmt * Math.sin(time * 2.7) * .07;
  noren.skew.x = Math.sin(time * 1.3) * .012 + rainAmt * Math.sin(time * 3.3) * .03; noren.pivot.set(STALL_X, GROUND - 186); noren.position.set(STALL_X, GROUND - 186);

  // figures
  const cx = custX(tt), walking = (tt > 1.6 && tt < 5.05) || tt > 10.8;
  const walkPhase = walking ? (tt > 10.8 ? (tt - 10.8) * 1.4 : (tt - 1.6) * 1.15) : 0;
  const walkAmt = walking ? clamp(tt > 10.8 ? (tt - 10.8) * 3 : (5.05 - tt) * 2.5, 0, 1) * clamp((tt - 1.6) * 3) : 0;
  monk.position.set(cx, GROUND); monkShadow.position.set(cx - 10, GROUND + 2); monkShadow.visible = cx > -1100;
  // turn to leave: flip horizontally once he walks away to the left? he exits left past the stall
  const custBow = win(tt, 5.3, 6.4, .35, .45) * .32 + win(tt, 10.0, 10.9, .25, .3) * .26;
  pose(monk, { bow: custBow, breath: time * .3, walk: walkPhase, walkAmt, sway: Math.sin(time * .7) * .3 });
  monk.visible = cx > -1100;
  const keepBow = win(tt, 5.1, 6.2, .35, .4) * .36 + win(tt, 9.9, 10.8, .25, .35) * .28;
  const flinch = CLEAR ? 0 : clamp(flashAt(tt) * 1.2);
  pose(keeper, { bow: keepBow, breath: time * .26 + .3, flinch, sway: Math.sin(time * .5) * .2 });
  // night: the keeper stays at the stall (lantern light); figures are lit warm at night
  const warm = lit * .5;
  keeper.tint = rgbHex(lerpRGB([1, 1, 1], [1.0, .86, .7], warm));

  // coins: 8 coins arc from the customer's bowl to the tray
  const coinT0 = 9.05;
  let landed = 0;
  flying.forEach((c, i) => {
    const st = coinT0 + i * .08, u = (tt - st) / .62;
    if (u < 0 || u > 1) { c.visible = false; if (u > 1) landed++; return; }
    c.visible = true;
    const a = { x: 218 - 150, y: GROUND - 300 }, b = { x: STALL_X - 110 + (i % 4) * 14, y: GROUND - 202 };
    c.x = lerp(a.x, b.x, u); c.y = lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * 120;
    c.scale.x = .34 * Math.cos(tt * 18 + i); c.scale.y = .34;
  });
  pile.children.forEach((c, i) => c.visible = i < (tt >= coinT0 ? landed + 2 : 2) && !(tt > 15.2 && !CLEAR && tt > 16.5 + i * .15));
  sparkle.forEach((s, i) => {
    const u = (tt - coinT0 - .5 - (i % 7) * .05) / .7;
    s.visible = u > 0 && u < 1; if (!s.visible) return;
    const ang = hash(i * 3) * 6.28, r = 20 + u * 60 * hash(i);
    s.position.set(STALL_X - 90 + Math.cos(ang) * r, GROUND - 204 + Math.sin(ang) * r * .6 - u * 30);
    s.width = s.height = 26 * (1 - u); s.alpha = 1 - u;
  });

  // rain
  rain.visible = rainAmt > 0;
  if (rain.visible) {
    const ang = .2 + Math.sin(time * .5) * .03;
    drops.forEach(s => {
      const span = H + 200, v = span * s.sp * 1.3;
      const y = ((s.y0 * span + time * v) % span) - 100;
      s.x = ((s.x0 * (W + 400) + (time * v) * Math.tan(ang)) % (W + 400)) - 200 - (y * Math.tan(ang));
      s.y = y; s.rotation = -ang; s.visible = hash(s.x0 * 99) < rainAmt;
    });
    rain.alpha = rainAmt;
    sheets.forEach((s, i) => { s.tilePosition.x = time * (40 + i * 30); s.tilePosition.y = time * (900 + i * 300); s.alpha = rainAmt * (.07 + .05 * Math.sin(time * .7 + i * 2)); });
    splashes.forEach((s, i) => {
      const u = ((time + s.ph * s.per) % s.per) / s.per, cyc = Math.floor((time + s.ph * s.per) / s.per);
      s.x = camX - 900 + hash(i * 13 + cyc * 7) * 1800; s.y = GROUND - 30 + hash(i * 3 + cyc * 11) * 260;
      const d = (s.y - (GROUND - 30)) / 260; s.width = (10 + u * 46) * (.5 + d); s.height = s.width * .28; s.alpha = (1 - u) * .7 * rainAmt;
    });
  } else { sheets.forEach(s => s.alpha = 0); splashes.forEach(s => s.alpha = 0); }
  refrSprite.y = (time * 420) % 256; refrSprite.x = Math.sin(time) * 10;
  refrF.scale.x = 3 * rainAmt; refrF.scale.y = 5 * rainAmt;

  // wet reflections
  const wetAmt = CLEAR ? 0 : ss(15.4, 17, tt);
  wet.alpha = wetAmt * .22; wet.tint = 0x8fa6d8;
  reflect.alpha = wetAmt * .5;
  reflParts.forEach(m => {
    const s = m.src; m.visible = s.visible;
    m.position.set(s.x, 2 * m.baseY - s.y); m.scale.set(s.scale.x, -s.scale.y * .9);
    if (m.pivot && s.pivot) m.pivot.copyFrom(s.pivot);
    m.tint = s.tint;
  });
  rippleSprite.y = (time * 30) % 256; rippleSprite.x = (time * 12) % 256;

  // lightning bolt
  bolt.clear(); boltGlow.clear();
  STRIKES.forEach((s, k) => {
    const d = tt - s; if (d < 0 || d > .5) return;
    const a = flashAt(tt) * (d < .35 ? 1 : 0); if (a < .02) return;
    const bp = boltPaths[k], ox = W * bp.x, L = H * bp.len, wdt = Math.max(2, W * .003);
    const path = (pts) => { bolt.moveTo(ox + pts[0][0] * L, pts[0][1] * L); pts.forEach(p => bolt.lineTo(ox + p[0] * L, p[1] * L)); };
    path(bp.pts); bolt.stroke({ width: wdt * 1.6, color: 0xf4f6ff, alpha: a, join: 'round', cap: 'round' });
    bp.br.forEach(b => { path(b); bolt.stroke({ width: wdt * .8, color: 0xdfe6ff, alpha: a * .8 }); });
    boltGlow.moveTo(ox + bp.pts[0][0] * L, 0); bp.pts.forEach(p => boltGlow.lineTo(ox + p[0] * L, p[1] * L));
    boltGlow.stroke({ width: wdt * 10, color: 0x8fa8ff, alpha: a * .7 });
  });
  flash.alpha = fl * .45;

  // big brush character
  const revealT = CLEAR ? 16.6 : 15.3;
  const ru = (tt - revealT);
  bigWrap.visible = ru > 0;
  if (bigWrap.visible) {
    const inA = easeOut(ru / .5), outA = 1 - ss(19.8, 21, tt) * (LOOP ? 1 : 0);
    bigWrap.position.set(W * (portrait ? .46 : .3), H * (portrait ? .33 : .36));
    bigWrap.scale.set(lerp(1.35, 1, easeOut(ru / .7)));
    bigFill.alpha = inA * outA; bigWrap.alpha = 1;
    bigInk.alpha = (CLEAR ? .22 : .5 + fl * .45) * inA * outA; bigInk.scale.set(1.05 + .02 * Math.sin(time * 2));
    const su = clamp((ru - .55) / .25); bigSeal.alpha = (su > 0 ? 1 : 0) * outA; bigSeal.scale.set((bigChar.style.fontSize / 420) * lerp(2.2, 1, easeOut(su)));
  }

  // filters on the painted world
  const fs = [grade];
  if (rayA > .01) fs.push(godray);
  if (rainAmt > .01) fs.push(refrF);
  const shockU = tt - 9.0;
  if (shockU > 0 && shockU < .9) { const p = Sx(STALL_X, GROUND - 200); shock.center = { x: p.x, y: p.y }; shock.time = shockU; shock.amplitude = 14 * (1 - shockU / .9); fs.push(shock); }
  if (lit > .05) { bloom.brightness = 1; bloom.bloomScale = .35 + lit * .5; fs.push(bloom); }
  root.filters = fs;
  dof.strength = 2 + .6 * Math.sin(time * .4);
  // screen shake on stamp + thunder
  const shake = (shockU > 0 && shockU < .25 ? (1 - shockU / .25) * 6 : 0) + fl * 5;
  root.x = (hash(Math.floor(time * 60)) - .5) * shake; root.y = (hash(Math.floor(time * 60) + 1) - .5) * shake;
  fx.x = root.x * .5;
  vignette.alpha = .55 + night * .45;

  // ---------- DOM ----------
  const tod = tt < 3 ? '清晨' : tt < 11.6 ? '午前' : tt < 14.4 ? '黄昏' : CLEAR && tt > 17.2 ? '翌日清晨' : '子夜';
  setText(ui.day, tod);
  // cash counts up on coin landing; rain claim deducts after reveal
  let cash = 1000 + (tt > coinT0 ? Math.round(96 * clamp((tt - coinT0 - .3) / 1.0)) : 0);
  if (!CLEAR && tt > 17.2) cash -= Math.round(200 * clamp((tt - 17.2) / 1.2));
  if (cash !== cashShown) { cashShown = cash; setText(ui.cash, String(cash)); ui.cash.classList.toggle('neg', !CLEAR && tt > 17.2); }
  show(ui.hud, tt > .3 && !(tt > 15.1 && tt < 16.6));
  show(ui.title, tt < 1.8);
  // speech bubble follows the customer's head
  const sayOn = win(tt, 5.6, 8.4, .25, .3);
  show(ui.say, sayOn > .5);
  if (sayOn > 0) { const h = Sx(cx - 40, GROUND - 430); ui.say.style.setProperty('--x', `${clamp(h.x, 150, W - 150)}px`); ui.say.style.setProperty('--y', `${h.y}px`); }
  show(ui.card, tt > 6.5 && tt < 11.4);
  const q = Math.round(lerp(60, 96, easeInOut((tt - 7.3) / 1.4)));
  setText(ui.quote, String(clamp(q, 60, 96)));
  ui.quoteBar.style.setProperty('--q', String(clamp((q - 40) / 120)));
  ui.stamp.classList.toggle('on', tt > 8.95);
  const capTxt = tt > 11.9 && tt < 14.4 ? '黄昏 · 收摊，等天气站揭晓' : '';
  setText(ui.cap, capTxt); show(ui.cap, !!capTxt);
  show(ui.res, tt > (CLEAR ? 17.6 : 16.6));
  document.body.dataset.night = night > .5 ? '1' : '0';
});
window.__seek = v => { t = v; clock = 100 + v; };
window.__time = () => t;
window.__ready = true;
})();
