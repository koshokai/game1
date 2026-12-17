"""Build v2 assets from Art Institute of Chicago CC0 paintings + a Poly Haven CC0 sky.
usage: python3 build_v2.py <dir with <aic id>.jpg> <polyhaven sky .hdr> <out dir>
"""
import sys, os, json
import numpy as np, cv2
from PIL import Image
SRC, HDR, OUT = sys.argv[1:4]
os.makedirs(OUT, exist_ok=True)
man = {}
def load(i): return cv2.cvtColor(cv2.imread(f"{SRC}/{i}.jpg"), cv2.COLOR_BGR2RGB).astype(np.float32) / 255
def save(name, rgb, a=None, q=86, maxW=None):
    arr = np.clip(rgb, 0, 1)
    if a is not None: arr = np.dstack([arr, np.clip(a, 0, 1)])
    im = Image.fromarray((arr * 255 + .5).astype(np.uint8), "RGBA" if a is not None else "RGB")
    if maxW and im.width > maxW: im = im.resize((maxW, round(im.height * maxW / im.width)), Image.LANCZOS)
    ext = "webp"
    im.save(f"{OUT}/{name}.{ext}", quality=q, method=6)
    man[name] = {"w": im.width, "h": im.height}
    print(name, im.size)
def feather(h, w, f):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    e = np.minimum.reduce([xx / (f * w), (w - 1 - xx) / (f * w), yy / (f * h), (h - 1 - yy) / (f * h)])
    t = np.clip(e, 0, 1); return t * t * (3 - 2 * t)
lum = lambda a: a[..., 0] * .299 + a[..., 1] * .587 + a[..., 2] * .114

# skies (crops of painted skies)
for name, i, box in [("sky_dawn", 94841, (0, 0, 800, 700)), ("sky_day", 37741, (0, 0, 1686, 470)),
                     ("sky_dusk", 14624, (0, 0, 1686, 300)), ("sky_storm", 47582, (0, 0, 1686, 600))]:
    a = load(i); x0, y0, x1, y1 = box; save(name, a[y0:y1, x0:x1], q=84)

# Monet field: mask away the sky above the hill line, soft painted edge
a = load(64818)
sig = np.zeros(a.shape[:2], np.uint8); sig[930:996, 30:360] = 255   # painter's signature
a = cv2.inpaint((a * 255).astype(np.uint8), sig, 15, cv2.INPAINT_TELEA).astype(np.float32) / 255
a = a[230:996]
H, W = a.shape[:2]
sky = a[:40].reshape(-1, 3).mean(0)
d = np.sqrt(((a - sky) ** 2).sum(-1))
d = cv2.GaussianBlur(d, (0, 0), 3)
line = np.array([np.argmax(d[:, x] > .12) for x in range(W)], np.float32)
line = cv2.GaussianBlur(line.reshape(1, -1), (0, 0), 9).ravel()
yy = np.arange(H, dtype=np.float32)[:, None]
alpha = np.clip((yy - line[None, :] + 6) / 22, 0, 1)
save("field", a, alpha, q=86)
man["field"]["line"] = [float(v) for v in line[::max(1, W // 64)]]

# Hiroshige: storm cloud band and rain lines (keyed against the grey sky)
h = load(64447)
cl = h[150:470, 160:1170]
paper = np.array([.55, .62, .63], np.float32)       # grey-blue sky under the cloud
dens = np.clip(1 - lum(cl) / lum(paper[None, None]), 0, 1)
ca = np.clip((dens - .2) / .45, 0, 1) * feather(*cl.shape[:2], .08)
save("storm_cloud", np.clip(cl * .9, 0, 1), ca, q=86)
rl = h[470:680, 170:1150]
bgc = cv2.GaussianBlur(rl, (0, 0), 6)
ld = np.clip((lum(bgc) - lum(rl)) / .18, 0, 1)
ld = np.where(ld > .25, ld, 0)
save("rainlines", np.ones_like(rl), ld, q=90)

# Poly Haven sky -> painterly clouds (alpha from whiteness) and soft cloud shadows
hdr = cv2.imread(HDR, cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)
tm = cv2.createTonemapReinhard(1.4, 0, 0, 0).process(hdr.astype(np.float32))
tm = np.clip(tm[100:512], 0, 1)
paint = cv2.stylization((tm * 255).astype(np.uint8), sigma_s=45, sigma_r=.35).astype(np.float32) / 255
rgb = cv2.cvtColor(paint, cv2.COLOR_BGR2RGB)
mx, mn = rgb.max(-1), rgb.min(-1)
white = np.clip((mn / np.maximum(mx, 1e-3) - .62) / .3, 0, 1) * np.clip((lum(rgb) - .35) / .3, 0, 1)
white = cv2.GaussianBlur(white, (0, 0), 1.2)
save("clouds", np.clip(rgb * 1.05, 0, 1), white, q=84, maxW=2048)
sh = cv2.GaussianBlur(white, (0, 0), 10)
sh = cv2.resize(sh, (1024, int(sh.shape[0] * 1024 / sh.shape[1])))
save("cloud_shadow", np.zeros((*sh.shape, 3), np.float32), sh, q=80)
json.dump(man, open(f"{OUT}/assets.json", "w"), indent=1)
