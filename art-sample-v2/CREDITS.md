# 素材来源 · Credits（v2）

## 画作：芝加哥艺术博物馆 · Art Institute of Chicago

以下作品都是公有领域作品。芝加哥艺术博物馆以 **CC0 1.0（公有领域贡献）** 开放这些作品的图像，可以商用，不需要署名；这里仍逐件列出，方便核查。
图像通过其开放接口下载（`api.artic.edu`，筛选 `is_public_domain=true`；图片来自 `www.artic.edu/iiif/2/{image_id}/full/1686,/0/default.jpg`）。
每个元素取自原图的哪个区域，写在 `tools/build_v2.py` 和 `tools/cut_figures.py` 里。

| 用在哪里 | 作品 Title | 作者 Artist | 年代 | 馆藏链接 | 许可 |
|---|---|---|---|---|---|
| 舞台：麦田、远山、麦垛 `field`（左右镜像加宽，抹去了签名） | Stacks of Wheat (End of Summer) | Claude Monet | 1890–91, oil on canvas | https://www.artic.edu/artworks/64818 | CC0 |
| 傍晚的天空 `sky_dusk` | Stacks of Wheat (End of Day, Autumn) | Claude Monet | 1890–91, oil on canvas | https://www.artic.edu/artworks/14624 | CC0 |
| 顾客：种麦的姑娘 `farmgirl`；清晨与晴天结局的天空 `sky_dawn` | The Song of the Lark | Jules Breton | 1884, oil on canvas | https://www.artic.edu/artworks/94841 | CC0 |
| 白天的天空 `sky_day`；大字「雨」的填色 | Watering Place at Marly | Alfred Sisley | 1875, oil on canvas | https://www.artic.edu/artworks/37741 | CC0 |
| 雨夜的天空 `sky_storm` | Hampstead, Stormy Sky | In the style of John Constable | 1814, oil on canvas | https://www.artic.edu/artworks/47582 | CC0 |
| 保险经纪人：撑伞的一对 `agent` | Paris Street; Rainy Day | Gustave Caillebotte | 1877, oil on canvas | https://www.artic.edu/artworks/20684 | CC0 |
| 夜雨的雨线 `rainlines`、压城的乌云 `storm_cloud` | Sudden Shower over Shin Ohashi Bridge and Atake, from "One Hundred Famous Views of Edo" | 歌川広重 Utagawa Hiroshige | 1857, color woodblock print | https://www.artic.edu/artworks/64447 | CC0 |

芝加哥艺术博物馆开放获取说明：https://www.artic.edu/open-access/open-access-images

## 天空：Poly Haven

| 用在哪里 | 资源 | 作者 | 许可 |
|---|---|---|---|
| 飘过的云 `clouds`（色调映射后做成油画笔触）、扫过麦田的云影 `cloud_shadow` | Kloofendal 48d Partly Cloudy (Pure Sky) HDRI, 2k | Greg Zaal（拍摄），Jarod Guest（天空处理） | CC0 |

链接：https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky ；许可说明：https://polyhaven.com/license

## 字体

三款字体都以 **SIL Open Font License 1.1** 发布，可以随商业应用分发。样片只打包了用到的字（`fonts/*-subset.woff2`，用 pyftsubset 生成），许可证全文在 `fonts/`。

| 用途 | 字体 | 版权 | 许可 |
|---|---|---|---|
| 界面正文 | Noto Sans SC（思源黑体） | Copyright 2014-2021 Adobe, with Reserved Font Name 'Source' | OFL 1.1，`fonts/OFL-NotoSansSC.txt` |
| 数字与英文 | Fraunces | Copyright 2018 The Fraunces Project Authors | OFL 1.1，`fonts/OFL-Fraunces.txt` |
| 标题、保单、大字「雨」「晴」 | Noto Serif SC（思源宋体） | Copyright 2012 Google Inc. | OFL 1.1，`fonts/OFL-NotoSerifSC.txt` |

来源：https://github.com/google/fonts/tree/main/ofl （notosanssc、fraunces、notoserifsc）

## 代码库

| 库 | 版本 | 许可 |
|---|---|---|
| PixiJS | 8.23.0 | MIT，`vendor/LICENSE-pixi.js.txt` |
| pixi-filters | 6.1.5 | MIT，`vendor/LICENSE-pixi-filters.txt` |

都从 npm 安装后放进 `vendor/`，运行时不访问任何外部网络。
