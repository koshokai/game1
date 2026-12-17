"""Cut figures out of oil paintings with GrabCut seeded by hand-drawn hints.
usage: python3 cut_figures.py <dir of originals named <aic id>.jpg> <out dir>
"""
import sys, json, os
import numpy as np, cv2
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]
SPECS = [
  {"name": "farmgirl", "src": 94841, "rect": [395, 300, 1235, 2050],
   "fg": [[[920, 360], [1080, 360], [1090, 560], [1170, 640], [1170, 1200], [1150, 1700], [1080, 1720], [1060, 1980], [930, 1980], [900, 1720], [790, 1700], [830, 1230], [850, 640], [910, 560]]],
   "pfg": [[[410, 1150], [740, 1130], [740, 1300], [420, 1300]]],
   "bg": [[[395, 600], [850, 600], [850, 820], [395, 820]], [[820, 320], [885, 320], [875, 560], [820, 600]], [[1200, 330], [1235, 330], [1235, 560], [1200, 560]],
          [[760, 1760], [828, 1760], [818, 2050], [760, 2050]], [[1135, 1760], [1235, 1760], [1235, 2050], [1135, 2050]], [[845, 470], [900, 470], [905, 590], [860, 600]], [[1015, 1880], [1135, 1880], [1135, 2050], [1015, 2050]]], "maxH": 1100},
  {"name": "agent", "src": 20684, "rect": [818, 255, 1500, 1309],
   "fg": [[[870, 462], [920, 365], [1010, 305], [1125, 275], [1210, 300], [1300, 380], [1415, 522], [1360, 505], [1180, 472], [1000, 466]],
          [[950, 560], [1040, 560], [1060, 700], [1080, 1000], [1060, 1290], [940, 1290], [900, 1000], [900, 700]],
          [[1260, 540], [1320, 540], [1340, 700], [1380, 1000], [1400, 1300], [1220, 1300], [1220, 1000], [1230, 700]]],
   "pfg": [], "bg": [[[1236, 335], [1300, 272], [1500, 255], [1500, 470], [1400, 455]], [[1120, 478], [1222, 478], [1222, 640], [1182, 700], [1120, 700]],
          [[1080, 478], [1098, 478], [1098, 620], [1080, 620]], [[1115, 1080], [1175, 1080], [1178, 1309], [1118, 1309]], [[856, 1190], [895, 1190], [900, 1309], [856, 1309]], [[850, 520], [940, 520], [940, 650], [850, 650]], [[1000, 255], [1110, 255], [1110, 271], [1000, 271]], [[1140, 255], [1240, 255], [1240, 288], [1140, 288]], [[1100, 1150], [1115, 1150], [1118, 1309], [1100, 1309]]], "maxH": 1100},
]
os.makedirs(OUT, exist_ok=True)
info = {}
for s in SPECS:
    img = cv2.imread(f"{SRC}/{s['src']}.jpg")
    H, W = img.shape[:2]
    m = np.full((H, W), cv2.GC_BGD, np.uint8)
    x0, y0, x1, y1 = s["rect"]; x1 = min(x1, W); y1 = min(y1, H)
    m[y0:y1, x0:x1] = cv2.GC_PR_BGD
    for p in s["pfg"]: cv2.fillPoly(m, [np.array(p, np.int32)], cv2.GC_PR_FGD)
    for p in s["fg"]: cv2.fillPoly(m, [np.array(p, np.int32)], cv2.GC_FGD)
    for p in s["bg"]: cv2.fillPoly(m, [np.array(p, np.int32)], cv2.GC_BGD)
    bg, fg = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(img, m, None, bg, fg, 8, cv2.GC_INIT_WITH_MASK)
    a = np.where((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD), 1.0, 0.0).astype(np.float32)
    # keep the largest component, fill holes, soften the edge like a painted contour
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > .5).astype(np.uint8))
    if n > 1:
        k = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); a = (lab == k).astype(np.float32)
    a = cv2.morphologyEx(a, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    a = cv2.erode(a, np.ones((3, 3), np.uint8))
    a = cv2.GaussianBlur(a, (0, 0), 1.8)
    rgba = np.dstack([cv2.cvtColor(img, cv2.COLOR_BGR2RGB), (a * 255).astype(np.uint8)])[y0:y1, x0:x1]
    ys, xs = np.where(rgba[..., 3] > 8)
    rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    im = Image.fromarray(rgba, "RGBA")
    k = min(1, s["maxH"] / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    im.save(f"{OUT}/{s['name']}.webp", quality=88, method=6)
    info[s["name"]] = {"w": im.width, "h": im.height, "src": s["src"], "trim": [int(x0 + xs.min()), int(y0 + ys.min())], "scale": k}
    print(s["name"], info[s["name"]])
json.dump(info, open(f"{OUT}/figures.json", "w"), indent=1)
