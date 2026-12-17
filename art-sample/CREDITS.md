# 素材来源 · Credits

样片中的所有画面元素都剪自大都会艺术博物馆（The Metropolitan Museum of Art）开放获取计划中的公有领域作品。
这些作品以 **CC0 1.0（公有领域贡献）** 发布，可以商用，无需署名；这里仍逐件列出，便于核查。
文件由 `tools/build_assets.py` 按亮度抠图生成（`tools/specs.json` 写明了每个元素取自原图的哪个区域）。

All imagery is cut from public-domain works in The Met's Open Access program, released under
**CC0 1.0 Universal**. Attribution is not required; it is listed here for traceability.

| 用在哪里 | 作品 Title | 作者 Artist | 年代 Date | 馆藏链接 Met object | 许可 |
|---|---|---|---|---|---|
| 远山与雾中松林 `far_mountains` | Landscape（山水图） | 狩野元信 Kano Motonobu | 16th century, Muromachi period; hanging scroll, ink on paper | https://www.metmuseum.org/art/collection/search/45070 | CC0 |
| 绢底 `silk`、远山线描 `ridge`、宝塔与城镇 `pagoda_town` | Panel with Landscape（缂丝山水） | Unidentified artist, China | late 18th century, Qing dynasty (Qianlong period); silk and metal thread tapestry (kesi) with ink and color | https://www.metmuseum.org/art/collection/search/70521 | CC0 |
| 街景（院墙、老树、避雨的山门与人群）`street`、摊棚屋顶 `stall_roof`、柳 `willow`、墨云 `clouds`、柜台木板纹理 | Taking Shelter from the Rain（雨宿り図屏風） | 英一蝶 Hanabusa Itchō | after 1709, Edo period; six-panel folding screen, ink and color on paper | https://www.metmuseum.org/art/collection/search/53401 | CC0 |
| 掌柜 `keeper`（右幅人物） | Hanshan and Shide（寒山拾得図） | 与謝蕪村 Yosa Buson | early 1770s, Edo period; diptych of hanging scrolls, ink and color on paper | https://www.metmuseum.org/art/collection/search/853209 | CC0 |
| 顾客：披蓑衣、戴斗笠、托钵的僧人 `monk` | The Monk Daitō Kokushi as a Beggar（大燈国師像） | 春荘宗椿 Shunsō Joshu | early 19th century, Edo period; hanging scroll, ink on paper | https://www.metmuseum.org/art/collection/search/78138 | CC0 |
| 前景竹 `bamboo` | Bamboo in Wind and Rain（风雨竹图） | 石涛 Shitao (Zhu Ruoji) | ca. 1694, Qing dynasty; hanging scroll, ink on paper | https://www.metmuseum.org/art/collection/search/49172 | CC0 |

图像通过 Met Collection API（`collectionapi.metmuseum.org`，只取 `isPublicDomain: true` 的作品）下载。
大都会博物馆的开放获取政策：https://www.metmuseum.org/policies/image-resources

## 字体 · Fonts

两款字体都以 **SIL Open Font License 1.1** 发布，可随商业应用分发；样片只打包了用到的字（`fonts/*-subset.woff2`，由 pyftsubset 生成），许可证全文见 `fonts/`。

| 用途 | 字体 | 版权 | 许可 |
|---|---|---|---|
| 标题、数字、印章、大字「雨」「晴」 | Ma Shan Zheng（马善政毛笔楷书） | Copyright 2018 The Ma Shan Zheng Project Authors | OFL 1.1，`fonts/OFL-MaShanZheng.txt` |
| 正文 | Noto Serif SC（思源宋体） | Copyright 2012 Google Inc. | OFL 1.1，`fonts/OFL-NotoSerifSC.txt` |

来源：https://github.com/google/fonts/tree/main/ofl/mashanzheng 、https://github.com/google/fonts/tree/main/ofl/notoserifsc

按 OFL 要求：子集字体不得冠以原保留字体名单独出售；随应用分发时附上许可证即可。

## 代码库 · Libraries

| 库 | 版本 | 许可 |
|---|---|---|
| PixiJS | 8.23.0 | MIT，`vendor/LICENSE-pixi.js.txt` |
| pixi-filters | 6.1.5 | MIT，`vendor/LICENSE-pixi-filters.txt` |

均从 npm 安装后拷入 `vendor/`，运行时不访问任何外部网络。
