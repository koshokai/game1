"""Pack v2 so it runs from local files: images -> assets.js (data URIs), fonts -> subset woff2 + fonts.css.
usage: python3 tools/bundle.py <font dir containing NotoSansSC[wght].ttf, Fraunces[SOFT,WONK,opsz,wght].ttf, NotoSerifSC[wght].ttf>
"""
import base64, json, os, sys, glob, subprocess
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FS = sys.argv[1]
b64 = lambda b: base64.b64encode(b).decode()
art = os.path.join(HERE, "assets", "art")
img = {os.path.splitext(os.path.basename(f))[0]: "data:image/webp;base64," + b64(open(f, "rb").read()) for f in sorted(glob.glob(art + "/*.webp"))}
open(os.path.join(HERE, "assets.js"), "w").write("window.ART=" + json.dumps({"img": img}) + ";\n")
text = open(os.path.join(HERE, "index.html"), encoding="utf8").read() + open(os.path.join(HERE, "sample.js"), encoding="utf8").read()
chars = "".join(sorted(set(c for c in text if ord(c) > 0x2000) | set(chr(i) for i in range(0x20, 0x7f))))
open("/tmp/_chars2.txt", "w", encoding="utf8").write(chars)
out = os.path.join(HERE, "fonts"); os.makedirs(out, exist_ok=True)
css = []
for fam, src, dst, wt in [("QSans", "NotoSansSC[wght].ttf", "notosanssc-subset.woff2", "100 900"),
                          ("QDisplay", "Fraunces[SOFT,WONK,opsz,wght].ttf", "fraunces-subset.woff2", "100 900"),
                          ("QSerif", "NotoSerifSC[wght].ttf", "notoserifsc-subset.woff2", "200 900")]:
    subprocess.run(["pyftsubset", os.path.join(FS, src), "--text-file=/tmp/_chars2.txt", "--flavor=woff2", "--layout-features=*", f"--output-file={out}/{dst}"], check=True)
    data = open(f"{out}/{dst}", "rb").read()
    css.append(f"@font-face{{font-family:{fam};src:url(data:font/woff2;base64,{b64(data)}) format('woff2');font-weight:{wt};font-display:block}}")
    print(fam, len(data) // 1024, "KB")
open(os.path.join(HERE, "fonts.css"), "w").write("\n".join(css) + "\n")
print(len(chars), "chars; assets.js", os.path.getsize(os.path.join(HERE, "assets.js")) // 1024, "KB")
