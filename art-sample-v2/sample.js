/* 晴雨保险行 · 画面样片 v2：印象派田园天气
 * Monet's wheat field as the stage, skies from five painters cross-fading with the hour,
 * Caillebotte's umbrella couple as the insurance agents, Breton's farm girl as the customer,
 * Hiroshige's rain lines for the downpour, a Poly Haven sky for drifting clouds and cloud shadows.
 * PixiJS v8 + pixi-filters, all local.  ?w=clear  ?t=12  ?pause=1  ?loop=0  ?ui=0  ?speed=0.12
 */
(async () => {
'use strict';
const Q = new URLSearchParams(location.search);
const CLEAR = Q.get('w') === 'clear';
const T0 = parseFloat(Q.get('t') || '0');
const PAUSE = Q.get('pause') === '1';
const LOOP = Q.get('loop') !== '0';
const SPEED = parseFloat(Q.get('speed') || '1');
document.documentElement.style.setProperty('--ts', String(1 / SPEED));
if (Q.get('ui') === '0') document.body.classList.add('noui');
const DUR = 21;
const F = PIXI.filters;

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
function keyframes(list, t) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 0; i < list.length - 1; i++) {
    const [ta, a] = list[i], [tb, b] = list[i + 1];
    if (t <= tb) { const u = easeInOut((t - ta) / (tb - ta)), o = {};
      for (const k in a) o[k] = Array.isArray(a[k]) ? lerpRGB(a[k], b[k], u) : lerp(a[k], b[k], u); return o; }
  }
  return list[list.length - 1][1];
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return PIXI.Texture.from(c); }
async function loadTex(uri) { const img = new Image(); img.src = uri; await img.decode(); return PIXI.Texture.from(img); }

await Promise.all(['40px QSans', '40px QDisplay', '900 100px QSerif'].map(f => document.fonts.load(f)));
PIXI.TextureSource.defaultOptions.autoGenerateMipmaps = true;
const app = new PIXI.Application();
await app.init({ resizeTo: window, antialias: true, background: 0x2b2a33, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true, preference: 'webgl' });
document.getElementById('stage').appendChild(app.canvas);
const TX = {};
for (const k in ART.img) TX[k] = await loadTex(ART.img[k]);
['clouds', 'cloud_shadow', 'rainlines'].forEach(k => TX[k].source.addressMode = 'repeat');

const gradTex = (stops, h = 256) => canvasTex(4, h, (g, w, hh) => { const gr = g.createLinearGradient(0, 0, 0, hh); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, w, hh); });
const radialTex = (size, stops) => canvasTex(size, size, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
const glowTex = radialTex(256, [[0, 'rgba(255,255,255,1)'], [.25, 'rgba(255,255,255,.55)'], [.6, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]);
const softTex = radialTex(256, [[0, 'rgba(255,255,255,1)'], [.72, 'rgba(255,255,255,.95)'], [1, 'rgba(255,255,255,0)']]);

// ---------- world ----------
const root = new PIXI.Container(); app.stage.addChild(root);
const world = new PIXI.Container(); root.addChild(world);
const glowLayer = new PIXI.Container(); app.stage.addChild(glowLayer);
const layers = {};
function layer(name, p) { const c = new PIXI.Container(); c.p = p; world.addChild(c); layers[name] = c; return c; }
function sprite(name, { x = 0, y = 0, w, h, ax = 0, ay = 0, alpha = 1 } = {}) {
  const s = new PIXI.Sprite(TX[name]); s.anchor.set(ax, ay);
  const k = w ? w / s.texture.width : h / s.texture.height; s.scale.set(k); s.position.set(x, y); s.alpha = alpha; return s;
}
const HORIZON = 470, GROUND = 800;

// skies: painted skies by different hands, cross-faded with the hour
const sky = layer('sky', .06);
const skyBase = new PIXI.Sprite(gradTex([[0, '#fff'], [1, '#fff']])); skyBase.x = -2500; skyBase.width = 5000; skyBase.y = -800; skyBase.height = 1400; sky.addChild(skyBase);
const SKIES = {};
for (const [k, w] of [['sky_dawn', 2700], ['sky_day', 2700], ['sky_dusk', 3200], ['sky_storm', 2700]]) {
  const s = sprite(k, { x: -w / 2, w }); s.y = HORIZON + 40 - s.height; s.alpha = 0; sky.addChild(s); SKIES[k] = s;
}
const sun = new PIXI.Sprite(softTex); sun.anchor.set(.5); sky.addChild(sun);
const sunHalo = new PIXI.Sprite(glowTex); sunHalo.anchor.set(.5); sunHalo.blendMode = 'add'; sky.addChild(sunHalo);

const cloudL = layer('clouds', .12);
const clouds = new PIXI.TilingSprite({ texture: TX.clouds, width: 5200, height: 412 }); clouds.x = -2600; clouds.y = -60; clouds.tileScale.set(1.25); clouds.height = 520; cloudL.addChild(clouds);
const stormL = layer('storm', .16);
const storm = new PIXI.TilingSprite({ texture: TX.storm_cloud, width: 5000, height: 320 }); storm.x = -2500; storm.tileScale.set(1.6); storm.height = 520; stormL.addChild(storm);
TX.storm_cloud.source.addressMode = 'mirror-repeat';

// Monet's field
const fieldL = layer('field', .55);
const FK = .8, FX = -300, FY = 374;
const field = sprite('field', { x: FX, y: FY, w: 1686 * FK }); fieldL.addChild(field);
const fieldM = sprite('field', { x: FX + 2, y: FY, w: 1686 * FK }); fieldM.scale.x *= -1; fieldL.addChild(fieldM);   // mirrored to widen the stage
const fieldR = sprite('field', { x: FX + 2 * 1686 * FK - 2, y: FY, w: 1686 * FK }); fieldR.scale.x *= -1; fieldL.addChild(fieldR);
const shadowMaskSprite = new PIXI.Sprite(gradTex([[0, 'rgba(255,255,255,0)'], [.12, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,1)']]));
shadowMaskSprite.x = -2600; shadowMaskSprite.width = 5200; shadowMaskSprite.y = 420; shadowMaskSprite.height = 700; fieldL.addChild(shadowMaskSprite);
const cloudShadow = new PIXI.TilingSprite({ texture: TX.cloud_shadow, width: 5200, height: 700 }); cloudShadow.x = -2600; cloudShadow.y = 420;
cloudShadow.tileScale.set(2.4, 3.2); cloudShadow.tint = 0x2a2850; cloudShadow.mask = shadowMaskSprite; fieldL.addChild(cloudShadow);
const haze = new PIXI.Sprite(gradTex([[0, 'rgba(255,255,255,0)'], [.45, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']])); haze.x = -2500; haze.width = 5000; haze.y = 380; haze.height = 160; fieldL.addChild(haze);

// near ground (lower band of the same painting, larger, a little softer)
const ground = layer('ground', 1);
const wet = new PIXI.Sprite(gradTex([[0, 'rgba(255,255,255,0)'], [.2, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,.1)']])); wet.x = -2500; wet.width = 5000; wet.y = 720; wet.height = 420; wet.blendMode = 'add'; wet.alpha = 0; ground.addChild(wet);
const reflect = new PIXI.Container(); ground.addChild(reflect);
const splashLayer = new PIXI.Container(); ground.addChild(splashLayer);

// ---------- stall: the agents' table ----------
const stall = layer('stall', 1);
const STALL_X = -170;
const paintFrame = (name, x, y, w, h) => new PIXI.Texture({ source: TX[name].source, frame: new PIXI.Rectangle(x, y, w, h) });
const woodTex = paintFrame('field', 1180, 330, 300, 200);   // Monet's haystack: warm ochre brushwork
const clothTex = paintFrame('clouds', 1460, 40, 300, 90);   // painterly white cloud as linen
const shadowTex = radialTex(128, [[0, 'rgba(20,15,30,.55)'], [.6, 'rgba(20,15,30,.2)'], [1, 'rgba(20,15,30,0)']]);
const stallShadow = new PIXI.Sprite(shadowTex); stallShadow.anchor.set(.5); stallShadow.position.set(STALL_X + 10, GROUND + 6); stallShadow.width = 460; stallShadow.height = 60;
function figure(name, h, cfg) {
  const tex = TX[name];
  const mesh = new PIXI.MeshPlane({ texture: tex, verticesX: 12, verticesY: 24 });
  mesh.scale.set(h / tex.height); mesh.pivot.set(tex.width * cfg.footX, tex.height);
  const buf = mesh.geometry.getBuffer('aPosition');
  mesh.fig = { base: Float32Array.from(buf.data), buf, w: tex.width, h: tex.height, ...cfg };
  return mesh;
}
function pose(mesh, { bow = 0, breath = 0, walk = 0, walkAmt = 0, flinch = 0, sway = 0, lift = 0 }) {
  const f = mesh.fig, d = f.buf.data, b = f.base, W = f.w, H = f.h;
  const wy = H * f.waist, wx = W * f.footX, br = Math.sin(breath * Math.PI * 2), ca = Math.cos(bow), sa = Math.sin(bow);
  const step = Math.sin(walk * Math.PI * 2), bob = -Math.abs(Math.cos(walk * Math.PI * 2)) * 14 * walkAmt;
  for (let i = 0; i < d.length; i += 2) {
    let x = b[i], y = b[i + 1]; const u = y / H;
    const chest = Math.exp(-Math.pow((u - f.chest) / .14, 2));
    x += (x - wx) * .014 * br * chest; y -= 2.6 * br * (1 - u) * (u < f.waist ? 1 : 0);
    x += sway * (1 - u) * 8;
    if (u < f.waist + .08) { const wgt = ss(f.waist + .08, f.waist - .12, u), dx = x - wx, dy = y - wy;
      x = lerp(x, wx + dx * ca - dy * sa * f.dir, wgt); y = lerp(y, wy + dx * sa * f.dir + dy * ca, wgt); }
    // the umbrella (top of the agents' texture) lifts with their arm
    if (lift && u < f.umb) y -= lift * (1 - u / f.umb) * 30;
    if (walkAmt > 0) {
      const leg = ss(f.legTop, 1, u), side = (b[i] - wx) / W;
      x += step * 20 * leg * walkAmt * (side < 0 ? 1 : -1) * .9 + step * 8 * leg * walkAmt;
      y += bob * (1 - leg * .6) - (side < 0 ? Math.max(0, step) : Math.max(0, -step)) * 14 * leg * leg * walkAmt;
      x += Math.sin(walk * Math.PI * 4) * 3 * (1 - u) * walkAmt;
    }
    if (flinch) { x += (x - wx) * -.03 * flinch - (1 - u) * 16 * flinch * f.dir; y += (1 - u) * 12 * flinch; }
    d[i] = x; d[i + 1] = y;
  }
  f.buf.update();
}
const agent = figure('agent', 470, { footX: .45, waist: .62, chest: .45, legTop: .85, dir: 1, umb: .3 });
agent.position.set(STALL_X, GROUND - 20);
const girl = figure('farmgirl', 372, { footX: .55, waist: .45, chest: .3, legTop: .8, dir: -1, umb: 0 });
girl.scale.x *= -1;   // she turns to face the agents

const table = new PIXI.Container();
{ const tw = 310, th = 118, tx = STALL_X - tw / 2 + 10, ty = GROUND - th;
  const front = new PIXI.Sprite(woodTex); front.position.set(tx, ty + 18); front.width = tw; front.height = th - 18; front.tint = 0xb08a68;
  const legs = new PIXI.Graphics().rect(tx + 8, ty + 20, 14, th - 20).rect(tx + tw - 22, ty + 20, 14, th - 20).fill({ color: 0x3a2a20, alpha: .9 });
  const cloth = new PIXI.Sprite(clothTex); cloth.position.set(tx - 14, ty - 6); cloth.width = tw + 28; cloth.height = 64; cloth.tint = 0xf2eadb;
  const clothShade = new PIXI.Graphics().rect(tx - 14, ty + 46, tw + 28, 12).fill({ color: 0x5b4a5e, alpha: .28 });
  const edge = new PIXI.Graphics().moveTo(tx - 14, ty + 58).lineTo(tx + tw + 14, ty + 58).stroke({ width: 2, color: 0x4a3a40, alpha: .5 });
  // a small hand-lettered sign leaning on the table
  const sign = new PIXI.Container(); sign.position.set(tx + tw - 120, ty - 70); sign.rotation = .05;
  const board = new PIXI.Sprite(paintFrame('sky_dawn', 80, 80, 300, 160)); board.width = 112; board.height = 70; board.tint = 0xf5e6c8;
  const frame = new PIXI.Graphics().roundRect(0, 0, 112, 70, 6).stroke({ width: 3, color: 0x4a3626 });
  const t1 = new PIXI.Text({ text: '晴雨保险', style: { fontFamily: 'QSerif', fontWeight: '900', fontSize: 24, fill: 0x3a2618 }, resolution: 1.2 }); t1.anchor.set(.5); t1.position.set(56, 26);
  const t2 = new PIXI.Text({ text: 'RAIN · SHINE', style: { fontFamily: 'QDisplay', fontSize: 12, fill: 0x8a3b26, letterSpacing: 2 }, resolution: 1.2 }); t2.anchor.set(.5); t2.position.set(56, 52);
  sign.addChild(board, frame, t1, t2);
  // contract papers and a coin tray
  const papers = new PIXI.Graphics().poly([tx + 60, ty + 4, tx + 150, ty - 2, tx + 158, ty + 22, tx + 66, ty + 28]).fill(0xfbf6ea).stroke({ width: 1, color: 0x8b7b6a, alpha: .6 })
    .poly([tx + 70, ty + 8, tx + 160, ty + 6, tx + 162, ty + 30, tx + 72, ty + 32]).fill(0xf4ecd9).stroke({ width: 1, color: 0x8b7b6a, alpha: .6 });
  for (let k = 0; k < 4; k++) papers.moveTo(tx + 82, ty + 14 + k * 4).lineTo(tx + 140, ty + 13 + k * 4).stroke({ width: 1, color: 0x7d6a5a, alpha: .5 });
  papers.circle(tx + 148, ty + 24, 5).fill({ color: 0xb3271d, alpha: .9 });
  const planks = new PIXI.Graphics();
  for (let k = 1; k < 5; k++) planks.moveTo(tx + 4, ty + 18 + k * (th - 18) / 5).lineTo(tx + tw - 4, ty + 18 + k * (th - 18) / 5 + (k % 2 ? 1.5 : -1)).stroke({ width: 1.6, color: 0x3a2618, alpha: .45 });
  planks.rect(tx, ty + 18, tw, th - 18).stroke({ width: 2.5, color: 0x2e2018, alpha: .75 });
  const shade = new PIXI.Sprite(gradTex([[0, 'rgba(40,25,20,.45)'], [.35, 'rgba(40,25,20,0)'], [1, 'rgba(40,25,20,.35)']])); shade.position.set(tx, ty + 18); shade.width = tw; shade.height = th - 18;
  table.addChild(legs, front, shade, planks, cloth, clothShade, edge, papers, sign);
  table.top = ty;
}
const coinTex = canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(26, 24, 4, 32, 32, 30); gr.addColorStop(0, '#fbe6a0'); gr.addColorStop(.7, '#cf9d3e'); gr.addColorStop(1, '#7a5a1e');
  g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 29, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = '#4d3510'; g.stroke();
  g.fillStyle = '#3a2810'; g.fillRect(25, 25, 14, 14); g.strokeStyle = 'rgba(255,245,210,.7)'; g.lineWidth = 2; g.beginPath(); g.arc(32, 32, 20, 3.6, 5.2); g.stroke();
});
const pile = new PIXI.Container(); pile.position.set(STALL_X - 58, table.top + 2);
for (let i = 0; i < 10; i++) { const c = new PIXI.Sprite(coinTex); c.anchor.set(.5); c.width = 24; c.height = 9; c.position.set((i % 4) * 15 - 22 + (i > 3 ? 7 : 0), -Math.floor(i / 4) * 5); c.visible = false; pile.addChild(c); }
// oil lamp on a post, lit at dusk
const lamp = new PIXI.Container(); lamp.position.set(STALL_X - 128, GROUND - 146);
{ const g = new PIXI.Graphics();
  g.ellipse(0, 22, 15, 5).fill(0x4a3424); g.rect(-5, 8, 10, 14).fill(0x6a4a2c);
  g.ellipse(0, -6, 11, 16).fill({ color: 0xf3e2b8, alpha: .55 }).stroke({ width: 1.5, color: 0x5a4632, alpha: .8 });
  g.ellipse(0, -4, 3, 6).fill(0xffd27a); g.ellipse(0, 7, 13, 4).fill(0x6a4a2c);
  lamp.addChild(g); }
const lampGlow = new PIXI.Sprite(glowTex); lampGlow.anchor.set(.5); lampGlow.blendMode = 'add'; lampGlow.tint = 0xffb060; lampGlow.width = lampGlow.height = 380; lampGlow.alpha = 0;
const lampCore = new PIXI.Sprite(glowTex); lampCore.anchor.set(.5); lampCore.blendMode = 'add'; lampCore.tint = 0xffe2a0; lampCore.width = lampCore.height = 46; lampCore.alpha = 0;
const pool = new PIXI.Sprite(glowTex); pool.anchor.set(.5); pool.blendMode = 'add'; pool.tint = 0xffa050; pool.width = 620; pool.height = 90; pool.alpha = 0;
glowLayer.addChild(lampGlow, lampCore, pool);
const girlShadow = new PIXI.Sprite(shadowTex); girlShadow.anchor.set(.5); girlShadow.width = 200; girlShadow.height = 34;
stall.addChild(stallShadow, agent, table, pile, lamp, girlShadow, girl);

// wet reflections (night rain)
const reflParts = [];
function mirror(src, baseY) {
  const m = src instanceof PIXI.MeshPlane ? new PIXI.Mesh({ geometry: src.geometry, texture: src.texture }) : new PIXI.Sprite(src.texture);
  m.baseY = baseY; m.src = src; reflect.addChild(m); reflParts.push(m); return m;
}
mirror(agent, GROUND); mirror(girl, GROUND);
const rippleTex = canvasTex(256, 256, (g, w, h) => { const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, v = 128 + 60 * Math.sin(y * .45 + Math.sin(x * .05) * 2) + 40 * Math.sin(x * .09 + y * .07);
    img.data[i] = v; img.data[i + 1] = 128 + 50 * Math.sin(y * .3 + x * .02); img.data[i + 2] = 128; img.data[i + 3] = 255; } g.putImageData(img, 0, 0); });
rippleTex.source.addressMode = 'repeat';
const rippleSprite = new PIXI.Sprite(rippleTex); rippleSprite.renderable = false; app.stage.addChild(rippleSprite);
reflect.filters = [new PIXI.DisplacementFilter({ sprite: rippleSprite, scale: 10 }), new PIXI.BlurFilter({ strength: 3, quality: 2 })];
reflect.alpha = 0;

// foreground: the lower band of Monet's field, near and out of focus
const fore = layer('fore', 1.4);
const foreStrip = new PIXI.Sprite(paintFrame('field', 0, 560, 1686, 206)); foreStrip.x = -1500; foreStrip.width = 3000; foreStrip.y = 880; foreStrip.height = 520;
const foreMask = new PIXI.Sprite(gradTex([[0, 'rgba(255,255,255,0)'], [.14, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,1)']])); foreMask.x = -1500; foreMask.width = 3000; foreMask.y = 880; foreMask.height = 520;
foreStrip.mask = foreMask; fore.addChild(foreStrip, foreMask);
const dof = new F.KawaseBlurFilter({ strength: 3, quality: 4 }); fore.filters = [dof];

// ---------- screen FX ----------
const fx = new PIXI.Container(); app.stage.addChild(fx);
const streakTex = canvasTex(8, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.7, 'rgba(235,240,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(3, 0, 2, h); });
const rain = new PIXI.Container(); fx.addChild(rain);
const drops = [];
for (let i = 0; i < 420; i++) { const s = new PIXI.Sprite(streakTex); s.anchor.set(.5); const d = hash(i * 3.1); s.x0 = hash(i * 7.7); s.y0 = hash(i * 1.3); s.sp = 1 + d * 1.1; s.alpha = .1 + d * .3; s.scale.set(.45 + d, .6 + d * 1.4); rain.addChild(s); drops.push(s); }
// Hiroshige's rain: his cut lines as sheets of rain, three depths
const sheets = [0, 1, 2].map(i => { const s = new PIXI.TilingSprite({ texture: TX.rainlines, width: 10, height: 10 }); s.alpha = 0; fx.addChild(s); return s; });
const ringTex = canvasTex(128, 40, (g, w, h) => { g.strokeStyle = 'rgba(230,236,255,.9)'; g.lineWidth = 3; g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - 3, h / 2 - 3, 0, 0, 7); g.stroke(); });
const splashes = []; for (let i = 0; i < 70; i++) { const s = new PIXI.Sprite(ringTex); s.anchor.set(.5); s.blendMode = 'add'; s.ph = hash(i * 5.3); s.per = .45 + hash(i * 2.9) * .4; s.alpha = 0; splashLayer.addChild(s); splashes.push(s); }
const boltGlow = new PIXI.Graphics(); boltGlow.blendMode = 'add'; boltGlow.filters = [new PIXI.BlurFilter({ strength: 14 })]; fx.addChild(boltGlow);
const bolt = new PIXI.Graphics(); bolt.blendMode = 'add'; fx.addChild(bolt);
const flash = new PIXI.Sprite(PIXI.Texture.WHITE); flash.blendMode = 'add'; flash.alpha = 0; flash.tint = 0xd8e0ff; fx.addChild(flash);
const vignette = new PIXI.Sprite(radialTex(512, [[0, 'rgba(0,0,0,0)'], [.6, 'rgba(0,0,0,0)'], [1, 'rgba(10,8,20,.5)']])); fx.addChild(vignette);
const refrTex = canvasTex(256, 256, (g, w, h) => { const img = g.createImageData(w, h); const r = rng(11); const cols = Array.from({ length: w }, () => r());
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; img.data[i] = 128 + 90 * (cols[x] - .5) * (.6 + .4 * Math.sin(y * .03 + cols[x] * 30)); img.data[i + 1] = 128 + 30 * (cols[(x + 7) % w] - .5); img.data[i + 2] = 128; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0); });
refrTex.source.addressMode = 'repeat';
const refrSprite = new PIXI.Sprite(refrTex); refrSprite.renderable = false; app.stage.addChild(refrSprite);
const refrF = new PIXI.DisplacementFilter({ sprite: refrSprite, scale: 0 });
const grade = new PIXI.ColorMatrixFilter();
const godray = new F.GodrayFilter({ angle: 30, parallel: false, gain: .45, lacunarity: 2.6, alpha: 0, center: { x: 0, y: 0 } });
const shock = new F.ShockwaveFilter({ center: { x: 0, y: 0 }, amplitude: 16, wavelength: 140, speed: 900, brightness: 1.06, radius: -1 });
const bloom = new F.AdvancedBloomFilter({ threshold: .7, bloomScale: .6, brightness: 1, blur: 6, quality: 5 });

// hero character: the glyph filled with paint (Poly Haven clouds for 雨, Breton's dawn for 晴)
const bigWrap = new PIXI.Container(); fx.addChild(bigWrap);
const BIG = CLEAR ? '晴' : '雨';
const bigStyle = { fontFamily: 'QSerif', fontWeight: '900', fontSize: 300, fill: 0xffffff, padding: 40 };
const bigChar = new PIXI.Text({ text: BIG, style: { ...bigStyle } }); bigChar.anchor.set(.5);
const bigShadow = new PIXI.Text({ text: BIG, style: { ...bigStyle, fill: CLEAR ? 0x5a2a10 : 0x0a0c1a } }); bigShadow.anchor.set(.5); bigShadow.filters = [new PIXI.BlurFilter({ strength: 18, quality: 3 })];
const bigFill = new PIXI.TilingSprite({ texture: CLEAR ? TX.sky_dawn : TX.sky_day, width: 10, height: 10 }); bigFill.anchor.set(.5);
bigFill.tint = CLEAR ? 0xffffff : 0xf4f7ff;
const bigMask = new PIXI.Sprite(); bigMask.anchor.set(.5); bigFill.mask = bigMask;
const bigSub = new PIXI.Text({ text: CLEAR ? 'CLEAR SKIES' : 'RAIN TONIGHT', style: { fontFamily: 'QDisplay', fontSize: 30, fill: 0xffffff, letterSpacing: 10, fontWeight: '600' } }); bigSub.anchor.set(.5);
bigWrap.addChild(bigShadow, bigFill, bigMask, bigSub);

// coins in flight
const flying = []; for (let i = 0; i < 9; i++) { const c = new PIXI.Sprite(coinTex); c.anchor.set(.5); c.visible = false; stall.addChild(c); flying.push(c); }
const sparkle = []; for (let i = 0; i < 14; i++) { const s = new PIXI.Sprite(glowTex); s.anchor.set(.5); s.blendMode = 'add'; s.tint = 0xffdf8a; s.visible = false; glowLayer.addChild(s); sparkle.push(s); }

// ---------- layout ----------
let W = 0, H = 0, S = 1, portrait = false;
function layout() {
  W = app.screen.width; H = app.screen.height; portrait = W < H;
  S = portrait ? H / 1180 : Math.max(H / 1000, W / 1750);
  flash.width = W; flash.height = H; vignette.width = W; vignette.height = H;
  sheets.forEach((s, i) => { s.width = W * 1.6; s.height = H * 1.6; s.x = -W * .3; s.y = -H * .3; s.rotation = .1 + i * .02; s.tileScale.set(.7 + i * .35); });
  const fs = portrait ? Math.min(W * .56, H * .28) : Math.min(W * .3, H * .38);
  bigChar.style.fontSize = fs; bigShadow.style.fontSize = fs;
  if (bigMask.texture && bigMask.texture !== PIXI.Texture.EMPTY) bigMask.texture.destroy(true);
  bigMask.texture = app.renderer.generateTexture({ target: bigChar, resolution: 1 });
  bigFill.width = fs * 1.4; bigFill.height = fs * 1.4; bigFill.tileScale.set(fs / 520);
  bigSub.style.fontSize = Math.max(14, fs * .085); bigSub.y = fs * .62;
}
layout(); app.renderer.on('resize', layout);

// ---------- DOM ----------
const $ = s => document.querySelector(s);
const ui = { hud: $('#hud'), cash: $('#cash'), tod: $('#tod'), say: $('#say'), card: $('#card'), quote: $('#quote'), bar: $('#quote-bar'), stamp: $('#stamp'), cap: $('#caption'), res: $('#result'), title: $('#title') };
const setText = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const show = (el, on) => el.classList.toggle('on', !!on);
if (CLEAR) {
  $('#result').classList.add('clear'); $('#res-icon').textContent = '晴';
  $('#res-a').textContent = '晴天 · 保费入账'; $('#res-amt').textContent = '+96';
  $('#res-from').textContent = '1000'; $('#res-to').textContent = '1096';
  $('#res-note').textContent = '六成的晴天，这一单赚了。报价只比期望赔付多 16，一场雨就要赔 200——别因为一次好运加大赌注。';
}

// ---------- timeline ----------
const GRADE = CLEAR ? [
  [0, { c: [1.04, .95, .9], sat: 1, br: 1 }], [3, { c: [1, 1, 1], sat: 1.04, br: 1.03 }], [11.6, { c: [1, 1, 1], sat: 1.04, br: 1.03 }],
  [13.6, { c: [1.1, .9, .76], sat: 1.08, br: .95 }], [15, { c: [.5, .58, .86], sat: .6, br: .66 }], [16.3, { c: [.6, .62, .82], sat: .7, br: .72 }],
  [18.2, { c: [1.08, .98, .86], sat: 1.08, br: 1.02 }], [21, { c: [1.03, 1, .95], sat: 1.06, br: 1.03 }]] : [
  [0, { c: [1.04, .95, .9], sat: 1, br: 1 }], [3, { c: [1, 1, 1], sat: 1.04, br: 1.03 }], [11.6, { c: [1, 1, 1], sat: 1.04, br: 1.03 }],
  [13.6, { c: [1.1, .9, .76], sat: 1.08, br: .95 }], [15, { c: [.52, .6, .88], sat: .55, br: .7 }], [21, { c: [.46, .55, .84], sat: .5, br: .64 }]];
// which painted sky is showing
const SKYMIX = CLEAR ? [
  [0, { dawn: 1, day: 0, dusk: 0, storm: 0 }], [3.2, { dawn: 0, day: 1, dusk: 0, storm: 0 }], [11.8, { dawn: 0, day: 1, dusk: 0, storm: 0 }], [13.4, { dawn: 0, day: 0, dusk: 1, storm: 0 }],
  [15, { dawn: 0, day: 0, dusk: .3, storm: .6 }], [16.4, { dawn: 0, day: 0, dusk: 0, storm: .5 }], [18, { dawn: 1, day: 0, dusk: 0, storm: 0 }], [21, { dawn: .4, day: .6, dusk: 0, storm: 0 }]] : [
  [0, { dawn: 1, day: 0, dusk: 0, storm: 0 }], [3.2, { dawn: 0, day: 1, dusk: 0, storm: 0 }], [11.8, { dawn: 0, day: 1, dusk: 0, storm: 0 }], [13.4, { dawn: 0, day: 0, dusk: 1, storm: 0 }],
  [15, { dawn: 0, day: 0, dusk: 0, storm: 1 }], [21, { dawn: 0, day: 0, dusk: 0, storm: 1 }]];
const SKYBASE = [[0, { c: [.95, .78, .62] }], [3, { c: [.74, .82, .92] }], [11.8, { c: [.74, .82, .92] }], [13.4, { c: [.94, .7, .55] }], [15, { c: [.3, .3, .36] }], [21, { c: [.3, .3, .36] }]];
const STRIKES = CLEAR ? [] : [15.25, 17.7, 19.6];
const boltPaths = STRIKES.map((_, k) => { const r = rng(100 + k * 17), pts = [[0, 0]]; let x = 0, y = 0;
  while (y < 1) { y += .04 + r() * .05; x += (r() - .5) * .12; pts.push([x, Math.min(1, y)]); }
  const br = []; for (let j = 0; j < 3; j++) { const st = pts[3 + Math.floor(r() * (pts.length - 6))]; let bx = st[0], by = st[1]; const b = [[bx, by]];
    for (let q = 0; q < 5; q++) { by += .04 + r() * .04; bx += (r() > .5 ? 1 : -1) * (.02 + r() * .06); b.push([bx, by]); } br.push(b); }
  return { pts, br, x: [.7, .3, .55][k], len: [.5, .42, .55][k] }; });
function flashAt(t) { let f = 0;
  for (const s of STRIKES) { const d = t - s; if (d >= 0 && d < 1.2) f = Math.max(f, Math.exp(-d * 7) * (d < .12 ? (Math.sin(d * 120) > 0 ? 1 : .35) : 1) + (d > .18 && d < .4 ? .55 * Math.exp(-(d - .18) * 10) : 0)); }
  return f; }
const STOP = 250;
const custX = tt => tt < 1.6 ? 1000 : tt < 5 ? lerp(1000, STOP, easeOut((tt - 1.6) / 3.4) * .3 + (tt - 1.6) / 3.4 * .7) : tt < 10.8 ? STOP : lerp(STOP, 1300, clamp((tt - 10.8) / 4.2));

let camX = 0, worldY = 0, last = performance.now(), t = T0, clock = 100 + T0, cashShown = 1000;
app.ticker.add(() => {
  const now = performance.now(); const dt = Math.min((now - last) / 1000 * SPEED, .05); last = now; clock += dt;
  if (!PAUSE) { t += dt; if (t > DUR) t = LOOP ? 0 : DUR; }
  const tt = t, time = clock;

  const zoom = 1 + win(tt, 6.2, 11.2, 1, 1.2) * .06 + win(tt, 15, 21, .6, .1) * .03;
  camX = portrait ? lerp(40, -150, ss(10.6, 14, tt)) + Math.sin(tt * .22) * 12 + lerp(25, -25, ss(0, 21, tt)) : 60 + Math.sin(tt * .22) * 24 + lerp(60, -50, ss(0, 21, tt));
  const sc = S * zoom;
  worldY = portrait ? H * .19 - 330 * sc : H * .58 - 600 * sc;
  world.scale.set(sc); world.position.set(W / 2, worldY); world.pivot.x = camX;
  for (const k in layers) layers[k].x = camX - camX * layers[k].p;
  glowLayer.scale.copyFrom(world.scale); glowLayer.position.copyFrom(world.position); glowLayer.pivot.copyFrom(world.pivot);
  const Sx = (x, y, p = 1) => ({ x: W / 2 + (x - camX * p) * sc, y: worldY + y * sc });

  const g = keyframes(GRADE, tt), mix = keyframes(SKYMIX, tt), sb = keyframes(SKYBASE, tt);
  const night = ss(14.2, 15.2, tt) * (CLEAR ? 1 - ss(16.4, 18, tt) : 1);
  const rainAmt = CLEAR ? 0 : ss(15.15, 16.0, tt);
  const fl = flashAt(tt);
  { const s = g.sat, br = g.br * (1 + fl * .8), c = g.c.map(v => v * (1 - fl * .4) + fl * .44);
    const lr = .299 * (1 - s), lg = .587 * (1 - s), lb = .114 * (1 - s);
    grade.matrix = [(lr + s) * c[0] * br, lg * c[0] * br, lb * c[0] * br, 0, 0, lr * c[1] * br, (lg + s) * c[1] * br, lb * c[1] * br, 0, 0, lr * c[2] * br, lg * c[2] * br, (lb + s) * c[2] * br, 0, 0, 0, 0, 0, 1, 0]; }
  skyBase.tint = rgbHex(sb.c);
  SKIES.sky_dawn.alpha = mix.dawn; SKIES.sky_day.alpha = mix.day; SKIES.sky_dusk.alpha = mix.dusk; SKIES.sky_storm.alpha = mix.storm;

  // sun
  const dawn = 1 - ss(0, 4, tt), dusk = win(tt, 11.6, 15, 1, .8), sunrise2 = CLEAR ? ss(16, 19.5, tt) : 0;
  let sunX = 472, sunY = lerp(470, 300, ss(0, 6, tt)), sunA = .95 * (1 - ss(4, 8, tt)) + .05;
  if (tt > 11) { sunX = lerp(-300, 700, ss(11, 14.5, tt)); sunY = lerp(260, 470, ss(11.5, 14.8, tt)); sunA = .9 * win(tt, 11.4, 15, .8, .8); }
  if (CLEAR && tt > 15.5) { sunX = -560; sunY = lerp(520, 280, easeOut(sunrise2)); sunA = ss(15.6, 16.8, tt); }
  sun.position.set(sunX, sunY); sun.width = sun.height = 80; sun.tint = 0xff7a48; sun.alpha = sunA * (.9 - dusk * .35);
  sunHalo.position.copyFrom(sun.position); sunHalo.width = sunHalo.height = 640; sunHalo.tint = 0xffb46a; sunHalo.alpha = sunA * (.4 + dawn * .3 - dusk * .15 + sunrise2 * .3);
  const rayA = Math.max(dawn * .8, sunrise2 * .85) * (1 - night * (CLEAR ? 1 - sunrise2 : 1));
  const sp = Sx(sunX, sunY, sky.p); godray.center = { x: sp.x, y: sp.y }; godray.time = time * .25; godray.alpha = rayA;

  // clouds drift; shadows of the same clouds sweep across the field
  clouds.tilePosition.x = -time * 22; clouds.alpha = (1 - ss(14, 15, tt)) * (.55 + .3 * ss(3, 5, tt)) + (CLEAR ? ss(16.5, 18.5, tt) * .6 : 0);
  clouds.tint = rgbHex(lerpRGB(lerpRGB([1, .86, .78], [1, 1, 1], ss(0, 3, tt)), [1, .72, .58], dusk));
  cloudShadow.tilePosition.x = -time * 22 * 2.4 / 1.25 * .55; cloudShadow.alpha = (CLEAR ? 1 - night : 1 - ss(13.5, 15, tt)) * .55 * ss(1.5, 4, tt);
  const stormAmt = CLEAR ? win(tt, 14.2, 17, 1, 1) * .6 : ss(13.9, 15.3, tt);
  storm.tilePosition.x = -time * 30; storm.y = lerp(-520, -80, stormAmt); storm.alpha = stormAmt;
  haze.alpha = .5 + dusk * .4 + rainAmt * .4; haze.tint = rgbHex(lerpRGB([.98, .9, .86], [.6, .62, .75], night));

  // lamp
  const lit = ss(12.8, 14.2, tt) * (CLEAR ? 1 - ss(17, 19, tt) : 1), fli = .88 + .12 * Math.sin(time * 9) * Math.sin(time * 5.3);
  lampGlow.position.set(lamp.x, lamp.y - 6); lampCore.position.copyFrom(lampGlow.position);
  lampGlow.alpha = lit * .8 * fli; lampCore.alpha = lit * fli; pool.position.set(lamp.x - 100, GROUND + 16); pool.alpha = lit * (.25 + rainAmt * .45) * fli;

  // figures
  const cx = custX(tt), walking = (tt > 1.6 && tt < 5.05) || tt > 10.8;
  const walkPhase = walking ? (tt > 10.8 ? (tt - 10.8) * 1.4 : (tt - 1.6) * 1.15) : 0;
  const walkAmt = walking ? clamp(tt > 10.8 ? (tt - 10.8) * 3 : (5.05 - tt) * 2.5, 0, 1) * clamp((tt - 1.6) * 3) : 0;
  const leaving = tt > 10.8;
  girl.scale.x = Math.abs(girl.scale.x) * (leaving ? 1 : -1);
  girl.position.set(cx, GROUND); girlShadow.position.set(cx, GROUND + 2); girl.visible = girlShadow.visible = cx < 1250;
  pose(girl, { bow: win(tt, 5.3, 6.4, .35, .45) * .22 + win(tt, 10.0, 10.9, .25, .3) * .18, breath: time * .3, walk: walkPhase, walkAmt, sway: Math.sin(time * .7) * .3 });
  const flinch = CLEAR ? 0 : clamp(fl * 1.2);
  pose(agent, { bow: win(tt, 5.1, 6.2, .35, .4) * .2 + win(tt, 9.9, 10.8, .25, .35) * .16, breath: time * .26 + .3, flinch, sway: Math.sin(time * .5) * .2 + rainAmt * Math.sin(time * 2.6) * .25, lift: rainAmt * .6 + win(tt, 5.1, 6.2, .35, .4) * .4 });
  agent.tint = rgbHex(lerpRGB([1, 1, 1], [1, .88, .74], lit * .5));

  // coins
  const coinT0 = 9.05; let landed = 0;
  flying.forEach((c, i) => { const st = coinT0 + i * .08, u = (tt - st) / .62;
    if (u < 0 || u > 1) { c.visible = false; if (u > 1) landed++; return; }
    c.visible = true; const a = { x: STOP - 110, y: GROUND - 220 }, b = { x: STALL_X - 48 + (i % 4) * 14, y: table.top };
    c.x = lerp(a.x, b.x, u); c.y = lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * 130; c.scale.set(.36 * Math.cos(tt * 18 + i), .36); });
  pile.children.forEach((c, i) => c.visible = i < (tt >= coinT0 ? landed + 2 : 2) && !(!CLEAR && tt > 16.5 + i * .15));
  sparkle.forEach((s, i) => { const u = (tt - coinT0 - .5 - (i % 7) * .05) / .7; s.visible = u > 0 && u < 1; if (!s.visible) return;
    const ang = hash(i * 3) * 6.28, r = 20 + u * 60 * hash(i); s.position.set(STALL_X - 30 + Math.cos(ang) * r, table.top - 4 + Math.sin(ang) * r * .6 - u * 30); s.width = s.height = 26 * (1 - u); s.alpha = 1 - u; });

  // rain
  rain.visible = rainAmt > 0;
  if (rain.visible) {
    const ang = .14 + Math.sin(time * .5) * .03;
    drops.forEach(s => { const span = H + 200, v = span * s.sp * 1.3, y = ((s.y0 * span + time * v) % span) - 100;
      s.x = ((s.x0 * (W + 400) + time * v * Math.tan(ang)) % (W + 400)) - 200 - y * Math.tan(ang); s.y = y; s.rotation = -ang; s.visible = hash(s.x0 * 99) < rainAmt; });
    rain.alpha = rainAmt * .8;
    sheets.forEach((s, i) => { s.tilePosition.y = time * (700 + i * 380); s.tilePosition.x = time * (20 + i * 10); s.alpha = rainAmt * (.32 - i * .07) * (1 + fl * .6); s.tint = 0xdfe7ff; });
    splashes.forEach((s, i) => { const u = ((time + s.ph * s.per) % s.per) / s.per, cyc = Math.floor((time + s.ph * s.per) / s.per);
      s.x = camX - 900 + hash(i * 13 + cyc * 7) * 1800; s.y = GROUND - 30 + hash(i * 3 + cyc * 11) * 260; const d = (s.y - (GROUND - 30)) / 260;
      s.width = (10 + u * 46) * (.5 + d); s.height = s.width * .28; s.alpha = (1 - u) * .7 * rainAmt; });
  } else { sheets.forEach(s => s.alpha = 0); splashes.forEach(s => s.alpha = 0); }
  refrSprite.y = (time * 420) % 256; refrF.scale.x = 3 * rainAmt; refrF.scale.y = 5 * rainAmt;
  const wetAmt = CLEAR ? 0 : ss(15.4, 17, tt);
  wet.alpha = wetAmt * .2; wet.tint = 0x9fb2e0; reflect.alpha = wetAmt * .5;
  reflParts.forEach(m => { const s = m.src; m.visible = s.visible; m.position.set(s.x, 2 * m.baseY - s.y); m.scale.set(s.scale.x, -s.scale.y * .9); m.pivot.copyFrom(s.pivot); m.tint = s.tint; });
  rippleSprite.y = (time * 30) % 256; rippleSprite.x = (time * 12) % 256;

  // lightning
  bolt.clear(); boltGlow.clear();
  STRIKES.forEach((s, k) => { const d = tt - s; if (d < 0 || d > .5) return; const a = fl * (d < .35 ? 1 : 0); if (a < .02) return;
    const bp = boltPaths[k], ox = W * bp.x, L = H * bp.len, wd = Math.max(2, W * .003);
    const path = (g2, pts) => { g2.moveTo(ox + pts[0][0] * L, pts[0][1] * L); pts.forEach(p => g2.lineTo(ox + p[0] * L, p[1] * L)); };
    path(bolt, bp.pts); bolt.stroke({ width: wd * 1.6, color: 0xf6f8ff, alpha: a, join: 'round', cap: 'round' });
    bp.br.forEach(b => { path(bolt, b); bolt.stroke({ width: wd * .8, color: 0xe2e8ff, alpha: a * .8 }); });
    path(boltGlow, bp.pts); boltGlow.stroke({ width: wd * 10, color: 0x9fb4ff, alpha: a * .7 }); });
  flash.alpha = fl * .4;

  // hero character
  const ru = tt - (CLEAR ? 16.8 : 15.3);
  bigWrap.visible = ru > 0;
  if (bigWrap.visible) {
    const inA = easeOut(ru / .5), outA = 1 - ss(19.8, 21, tt) * (LOOP ? 1 : 0);
    bigWrap.position.set(portrait ? W * .5 : W * .64, portrait ? H * .3 : H * .33);
    bigWrap.scale.set(lerp(1.3, 1, easeOut(ru / .7)));
    bigFill.alpha = inA * outA; bigShadow.alpha = inA * outA * (CLEAR ? .85 : .8);
    bigFill.tilePosition.x = -time * 12; bigSub.alpha = clamp((ru - .5) / .4) * outA;
  }

  const fs = [grade];
  if (rayA > .01) fs.push(godray);
  if (rainAmt > .01) fs.push(refrF);
  const shockU = tt - 9.0;
  if (shockU > 0 && shockU < .9) { const p = Sx(STALL_X, table.top - 40); shock.center = { x: p.x, y: p.y }; shock.time = shockU; shock.amplitude = 12 * (1 - shockU / .9); fs.push(shock); }
  if (lit > .05) { bloom.bloomScale = .3 + lit * .45; fs.push(bloom); }
  root.filters = fs;
  dof.strength = 3 + Math.sin(time * .4);
  const shake = (shockU > 0 && shockU < .25 ? (1 - shockU / .25) * 5 : 0) + fl * 5;
  root.x = (hash(Math.floor(time * 60)) - .5) * shake; root.y = (hash(Math.floor(time * 60) + 1) - .5) * shake;
  vignette.alpha = .5 + night * .5;

  // DOM
  setText(ui.tod, tt < 3 ? '清晨' : tt < 11.6 ? '上午' : tt < 14.4 ? '傍晚' : CLEAR && tt > 17.2 ? '翌日清晨' : '深夜');
  let cash = 1000 + (tt > coinT0 ? Math.round(96 * clamp((tt - coinT0 - .3) / 1)) : 0);
  if (!CLEAR && tt > 17.2) cash -= Math.round(200 * clamp((tt - 17.2) / 1.2));
  if (cash !== cashShown) { cashShown = cash; setText(ui.cash, String(cash)); ui.cash.classList.toggle('neg', !CLEAR && tt > 17.2); }
  show(ui.hud, tt > .3 && !(tt > 15.1 && tt < 16.6));
  show(ui.title, tt < 1.8);
  const sayOn = win(tt, 5.6, 8.4, .25, .3); show(ui.say, sayOn > .5);
  if (sayOn > 0) { const h = Sx(cx - 10, GROUND - 390); ui.say.style.setProperty('--x', `${clamp(h.x, 170, W - 170)}px`); ui.say.style.setProperty('--y', `${Math.max(h.y, portrait ? 250 : 170)}px`); }
  show(ui.card, tt > 6.5 && tt < 11.4);
  const q = clamp(Math.round(lerp(60, 96, easeInOut((tt - 7.3) / 1.4))), 60, 96);
  setText(ui.quote, String(q)); ui.bar.style.setProperty('--q', String(clamp((q - 40) / 120)));
  ui.stamp.classList.toggle('on', tt > 8.95);
  const capTxt = tt > 11.9 && tt < 14.4 ? '傍晚 · 等待天气揭晓' : ''; setText(ui.cap, capTxt); show(ui.cap, !!capTxt);
  show(ui.res, tt > (CLEAR ? 17.6 : 16.6));
});
window.__seek = v => { t = v; clock = 100 + v; };
window.__ready = true;
})();
