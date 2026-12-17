"""Cut painted elements out of CC0 museum scans by luminance keying.

For every element: estimate the local paper/silk colour, derive ink density,
turn density into alpha and un-mix the ink colour so paper becomes transparent.
Figures additionally get a filled silhouette so pale robes stay opaque.
"""
import json, sys, os
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS = None

SRC = sys.argv[1]   # dir with originals
OUT = sys.argv[2]   # output asset dir
ONLY = sys.argv[3:] # optional subset
os.makedirs(OUT, exist_ok=True)

def load(i):
    return np.asarray(Image.open(f"{SRC}/{i}.jpg").convert("RGB")).astype(np.float32) / 255.0

def lum(a):
    return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114

def paper_estimate(img, k):
    """Local paper colour: normalised blur of the brightest pixels in each neighbourhood."""
    L = lum(img)
    k = max(3, int(k) | 1)
    lmax = cv2.dilate(L, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    lmax = cv2.GaussianBlur(lmax, (0, 0), k / 3)
    m = (L >= lmax - 0.07).astype(np.float32)
    s = k * 0.8
    w = cv2.GaussianBlur(m, (0, 0), s) + 1e-4
    P = np.stack([cv2.GaussianBlur(img[..., c] * m, (0, 0), s) / w for c in range(3)], -1)
    return P

def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def poly_mask(shape, polys, feather):
    m = np.zeros(shape, np.uint8)
    for p in polys:
        cv2.fillPoly(m, [np.array(p, np.int32)], 255)
    m = m.astype(np.float32) / 255
    if feather:
        m = cv2.GaussianBlur(m, (0, 0), feather)
    return m

def build(spec):
    img = load(spec["src"])
    x0, y0, x1, y1 = spec["box"]
    for sx in spec.get("seams", []):
        m = np.zeros(img.shape[:2], np.uint8); m[:, sx - 7:sx + 8] = 255
        img = cv2.inpaint((img * 255).astype(np.uint8), m, 9, cv2.INPAINT_TELEA).astype(np.float32) / 255
    img = img[y0:y1, x0:x1].copy()
    H, W = img.shape[:2]
    mode = spec.get("mode", "key")
    if mode == "silk":
        return silk(img, spec)
    P = paper_estimate(img, spec.get("paperK", max(H, W) / 10))
    if "paperRGB" in spec:
        P[:] = np.array(spec["paperRGB"], np.float32)
    if spec.get("chan") == "r":
        L, Lp = img[..., 0] * 0.7 + img[..., 1] * 0.3, P[..., 0] * 0.7 + P[..., 1] * 0.3
    else:
        L, Lp = lum(img), lum(P)
    d = np.clip(1 - L / np.maximum(Lp, 1e-3), 0, 1)
    if spec.get("denoise", 1.2):
        d = cv2.GaussianBlur(d, (0, 0), spec.get("denoise", 1.2))
    lo, hi = spec.get("lohi", (0.05, 0.55))
    a = smooth(d, lo, hi) ** spec.get("gamma", 1.0)
    a *= spec.get("gain", 1.0)
    if mode == "figure":
        core = (d > spec.get("fillT", 0.12)).astype(np.uint8)
        r = spec.get("close", 15)
        core = cv2.morphologyEx(core, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r, r)))
        lab, n = ndi.label(core)
        if n:
            sizes = ndi.sum(core, lab, range(1, n + 1))
            keep = np.zeros(n + 1, bool)
            mn = spec.get("minComp", 0.02) * sizes.max()
            keep[1:] = sizes >= mn
            core = keep[lab]
        sil = ndi.binary_fill_holes(core).astype(np.float32)
        sil = cv2.erode(sil, np.ones((3, 3), np.uint8))
        sil = cv2.GaussianBlur(sil, (0, 0), 1.6)
        a = np.maximum(a, sil * spec.get("fillA", 0.96))
        a *= np.clip(sil * 1.5, 0, 1) if spec.get("clipToSil", True) else 1
    body = None
    if mode == "hybrid":
        body = poly_mask((H, W), [[(px - x0, py - y0) for px, py in p] for p in spec["body"]], spec.get("feather", 2))
        a = np.maximum(a, body)
    if "polys" in spec:
        a *= poly_mask((H, W), [[(px - x0, py - y0) for px, py in p] for p in spec["polys"]], spec.get("feather", 3))
    for (ex0, ey0, ex1, ey1) in spec.get("erase", []):
        a[max(0, ey0 - y0):max(0, ey1 - y0), max(0, ex0 - x0):max(0, ex1 - x0)] = 0
    if spec.get("edgeFade"):
        f = spec["edgeFade"]
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        e = np.minimum.reduce([xx / (f * W), (W - 1 - xx) / (f * W), yy / (f * H), (H - 1 - yy) / (f * H)])
        a *= smooth(e, 0, 1)
    if mode == "polygon":
        # opaque painted object (buildings): keep the paint, alpha from the polygon only
        col = img
        if spec.get("dePaper"):
            col = np.clip(img / np.maximum(P, 1e-3) * np.array(spec["dePaper"], np.float32), 0, 1)
    else:
        # un-mix: pixel = paper*(1-a) + ink*a
        aa = np.maximum(a, 0.08)[..., None]
        col = np.clip((img - P * (1 - aa)) / aa, 0, 1)
        if body is not None:
            col = col * (1 - body[..., None]) + img * body[..., None]
        if mode == "figure":
            # inside the silhouette keep the painting as it is, normalised against paper
            ins = cv2.GaussianBlur((a > 0.5).astype(np.float32), (0, 0), 1)[..., None]
            tone = np.clip(img / np.maximum(P, 1e-3) * np.array(spec.get("paperTone", (0.93, 0.89, 0.80)), np.float32), 0, 1)
            col = col * (1 - ins) + tone * ins
    sat = spec.get("sat", 1.0)
    if sat != 1.0:
        g = lum(col)[..., None]
        col = g + (col - g) * sat
    out = np.dstack([np.clip(col, 0, 1), np.clip(a, 0, 1)])
    # trim
    ys, xs = np.where(out[..., 3] > 0.01)
    if len(ys) and spec.get("trim", True):
        pad = 4
        ty0, ty1 = max(0, ys.min() - pad), min(H, ys.max() + pad)
        tx0, tx1 = max(0, xs.min() - pad), min(W, xs.max() + pad)
        out = out[ty0:ty1, tx0:tx1]
    else:
        tx0 = ty0 = 0
    im = Image.fromarray((out * 255 + 0.5).astype(np.uint8), "RGBA")
    if spec.get("flip"):
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    s = spec.get("maxSide", 1400) / max(im.size)
    if s < 1:
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    else:
        s = 1
    im.save(f"{OUT}/{spec['name']}.webp", quality=spec.get("q", 88), method=6)
    return {"w": im.width, "h": im.height, "scale": s, "trim": [int(tx0 + x0), int(ty0 + y0)]}

def silk(img, spec):
    """Seamless aged-silk tile: keep mid-frequency weave and stains, drop global gradient, mirror-wrap."""
    g = cv2.GaussianBlur(img, (0, 0), max(img.shape[:2]) / spec.get("flatDiv", 10))
    flat = img / np.maximum(g, 1e-3) * img.reshape(-1, 3).mean(0)
    t = flat
    gl = lum(t)[..., None]
    t = gl + (t - gl) * spec.get("sat", 0.6)
    t = np.clip(t, 0, 1)
    T = spec.get("tile", 1024)
    im = Image.fromarray((t * 255).astype(np.uint8)).resize((T // 2, T // 2), Image.LANCZOS)
    a = np.asarray(im)
    row = np.concatenate([a, a[:, ::-1]], 1)
    full = np.concatenate([row, row[::-1]], 0)
    Image.fromarray(full).save(f"{OUT}/{spec['name']}.jpg", quality=90)
    return {"w": T, "h": T}

specs = json.load(open(os.path.join(os.path.dirname(__file__), "specs.json")))
manifest_path = f"{OUT}/cutouts.json"
man = json.load(open(manifest_path)) if os.path.exists(manifest_path) else {}
for sp in specs:
    if ONLY and sp["name"] not in ONLY:
        continue
    info = build(sp)
    info["src"] = sp["src"]
    man[sp["name"]] = info
    print(sp["name"], info)
json.dump(man, open(manifest_path, "w"), indent=1)
