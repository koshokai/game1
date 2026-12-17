"""Pack the sample so it runs from local files (file:// included):
images -> assets.js as data URIs, fonts -> subset woff2 + fonts.css with data URIs.
usage: python3 tools/bundle.py <dir with MaShanZheng-Regular.ttf and NotoSerifSC[wght].ttf>
"""
import base64, json, os, sys, glob, io, subprocess
from PIL import Image
import numpy as np
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTSRC = sys.argv[1]
b64 = lambda b: base64.b64encode(b).decode()
art = os.path.join(HERE, "assets", "art")
img = {}
for f in sorted(glob.glob(art + "/*.webp")) + [art + "/silk.jpg"]:
    name = os.path.splitext(os.path.basename(f))[0]
    mime = "image/webp" if f.endswith(".webp") else "image/jpeg"
    img[name] = f"data:{mime};base64," + b64(open(f, "rb").read())
cut = json.load(open(art + "/cutouts.json"))
open(os.path.join(HERE, "assets.js"), "w").write("window.ART=" + json.dumps({"img": img, "cut": cut}) + ";\n")
# characters used by the page
text = open(os.path.join(HERE, "index.html"), encoding="utf8").read() + open(os.path.join(HERE, "sample.js"), encoding="utf8").read()
chars = sorted(set(c for c in text if ord(c) > 0x2000) | set(chr(i) for i in range(0x20, 0x7f)) | set("０１２３４５６７８９"))
open("/tmp/_chars.txt", "w", encoding="utf8").write("".join(chars))
out = os.path.join(HERE, "fonts")
os.makedirs(out, exist_ok=True)
faces = [("MaShan", "MaShanZheng-Regular.ttf", "mashanzheng-subset.woff2", "400"),
         ("Body", "NotoSerifSC[wght].ttf", "notoserifsc-subset.woff2", "200 900")]
css = []
for fam, src, dst, wt in faces:
    subprocess.run(["pyftsubset", os.path.join(FONTSRC, src), "--text-file=/tmp/_chars.txt", "--flavor=woff2",
                    "--layout-features=*", f"--output-file={out}/{dst}"], check=True)
    data = open(f"{out}/{dst}", "rb").read()
    css.append(f"@font-face{{font-family:{fam};src:url(data:font/woff2;base64,{b64(data)}) format('woff2');font-weight:{wt};font-display:block}}")
    print(fam, len(data) // 1024, "KB")
# rice-paper fibre texture: the silk tile, lightened and desaturated
s = np.asarray(Image.open(art + "/silk.jpg").convert("L").resize((360, 360))).astype(np.float32) / 255
s = 1 - (1 - (s - s.mean() + 0.85)) * 1.4
im = Image.fromarray((np.clip(s, 0, 1) * 255).astype(np.uint8))
bio = io.BytesIO(); im.save(bio, "JPEG", quality=80)
css.append(f":root{{--fibre:url(data:image/jpeg;base64,{b64(bio.getvalue())})}}")
open(os.path.join(HERE, "fonts.css"), "w").write("\n".join(css) + "\n")
print(len(chars), "chars;", "assets.js", os.path.getsize(os.path.join(HERE, "assets.js")) // 1024, "KB")
