# 画面样片：活的手卷

用免费资源把《晴雨保险行》的画面升级的验证样片。不改动正式游戏，只演示一段约 21 秒的固定脚本：

1. 清晨街市：远山、宝塔、街巷、摊位、前景竹柳分层视差，朝阳带丁达尔光。
2. 披蓑衣的僧人走到摊前，与掌柜互相作揖，问“明日若下雨，赔我二百文，保费几何？”
3. 保单浮出，报价滑到 96 文（期望赔付 80 文），盖下「保」字印，铜钱飞进钱盘。
4. 黄昏：调色转暖，灯笼点亮，雾气变浓。
5. 子夜揭晓：乌云压城、闪电、大字「雨」、雨幕折射、溅水、地面倒影，金库 1096 → 896。

`?w=clear` 是晴天结局：夜色转成金色日出、丁达尔光、大字「晴」、保费入库。

## 打开

双击 `index.html` 即可（图片和字体都以 data URI 打包在 `assets.js`、`fonts.css` 里，`file://` 下也能跑）。
也可以 `python3 -m http.server` 后访问 `/art-sample/`。

URL 参数：`?w=clear` 晴天结局 · `?t=9.3` 从第 9.3 秒开始 · `?pause=1` 定格 · `?loop=0` 不循环 · `?ui=0` 隐藏界面 · `?speed=0.12` 放慢游戏时钟（录屏用）

## 怎么做的

- **剪纸式取材**：`tools/build_assets.py` 对每个元素估计局部纸/绢底色（邻域最亮像素的归一化模糊），用墨的浓度做 alpha，再反解出墨色，纸面就透明了；人物额外做填充轮廓，浅色衣袍不会被抠穿；建筑用多边形 + 亮度混合。屏风的折缝用 inpaint 抹掉。`tools/specs.json` 记录了每块取自原图哪个区域。
- **人物动画**：剪下的人物贴在 12×24 的网格（PixiJS `MeshPlane`）上，逐帧变形顶点：呼吸（胸口起伏）、作揖（腰以上绕腰部旋转）、行走（下摆左右交替、身体起伏、点头）、受惊（雷电时后缩）。
- **GPU 效果**（PixiJS v8 + pixi-filters，本地打包）：ColorMatrix 分时调色（晨/午/昏/夜/闪电）、GodrayFilter 朝阳光束、DisplacementFilter 雨幕折射与倒影水纹、AdvancedBloom 灯笼辉光（加色混合层不参与夜色压暗）、KawaseBlur 前景景深、ShockwaveFilter 盖印冲击、粒子雨丝/雨幕/溅水、程序生成的闪电。
- **界面**：DOM 浮层，宣纸纹理 + 毛边（SVG 位移滤镜只作用在纸面，不碰文字），印章用马善政毛笔楷书；正文用思源宋体，保证小字清楚。

## 重新生成素材

```bash
# 1) 下载 CREDITS.md 里列出的原图到某个目录（文件名为 Met objectID.jpg）
python3 tools/build_assets.py <原图目录> assets/art
# 2) 打包图片与字体子集（需要 fonttools、brotli；字体目录里放 MaShanZheng-Regular.ttf 和 NotoSerifSC[wght].ttf）
python3 tools/bundle.py <字体目录>
```

截图（iPhone 13 @2x 与 1280×800，JPEG）与视频（mp4）在 `shots/`，素材出处见 `CREDITS.md`。
