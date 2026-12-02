<p align="center">
  <img src="https://raw.githubusercontent.com/suozi44/versecut/main/docs/assets/versecut-hero-banner.jpg" alt="Versecut（词镜）— 把每一句歌词，编译成电影" width="100%" />
</p>

<p align="center">
  <a href="README.md"><strong>English</strong></a> &nbsp;·&nbsp;
  <a href="#11-大手工电影级画风">11 大手工画风</a> &nbsp;·&nbsp;
  <a href="#跨风格物理媒介转场引擎">跨风格物理转场</a> &nbsp;·&nbsp;
  <a href="#极速上手">极速上手</a> &nbsp;·&nbsp;
  <a href="https://github.com/suozi44/versecut/blob/main/GETTING-STARTED.md">起步指南</a> &nbsp;·&nbsp;
  <a href="https://github.com/suozi44/versecut/blob/main/ROADMAP.md">长期路线图</a>
</p>

<p align="center">
  <a href="https://github.com/suozi44/versecut/actions/workflows/ci.yml"><img src="https://github.com/suozi44/versecut/actions/workflows/ci.yml/badge.svg" alt="Versecut CI" /></a>
  <img src="https://img.shields.io/badge/版本-v3.0.0-D97757?style=flat-square" alt="v3.0.0" />
  <img src="https://img.shields.io/badge/开源协议-MIT-6A9BCC?style=flat-square" alt="MIT" />
  <img src="https://img.shields.io/badge/运行时-Node%2018%2B%20%7C%20零%20Python%20%7C%20核心零%20npm-788C5D?style=flat-square" alt="零 Python 零核心 npm" />
  <img src="https://img.shields.io/badge/画幅-16%3A9%20横屏%20%26%209%3A16%20抖音安全区-E9B96E?style=flat-square" alt="双画幅安全区" />
  <img src="https://img.shields.io/badge/支持宿主-Claude%20Code%20%7C%20Codex-141413?style=flat-square" alt="Claude Code & Codex" />
</p>

---

**Versecut（词镜）** 是一款专为 **Claude Code / Codex** 打造的开源歌词驱动代码 MV 导演 Skill 与确定性渲染引擎。它只服务**带人声歌词的歌曲**，用纯 Node.js ESM + Chromium 原生 CDP + FFmpeg（以及可选 Remotion 工程导出），把每一句歌词编译成电影级、逐帧可复现的代码动画短片。

> **核心主旨：只做歌词驱动叙事，绝不做无词纯音乐频谱！**  
> 全程严守 **「词 → 意（大白话）→ 画（单主角具象动作）→ 拍（人声优先 + 真实声学观测）→ 声（原唱纯净直通）」**。即使关掉字幕，普通观众也能在 1 秒内看懂这句歌词里主角正在做什么、情绪发生了什么转折。

---

## 代际跨越：v2.0 旧版 → v3.0 Versecut（词镜）

<p align="center">
  <img src="https://raw.githubusercontent.com/suozi44/versecut/main/docs/assets/versecut-before-after.jpg" alt="v2 到 v3 Versecut 视觉与架构进化对比" width="100%" />
</p>

| 维度 | v2.0 旧版（已归档于 `archive/v2-legacy-9c2a544`） | **v3.0 Versecut（词镜）** |
| :--- | :--- | :--- |
| **视觉审美与画质** | 384×216 软件像素色块与火柴人 | **1920×1080 & 1080×1920** 6 层电影光学舞台 + **11 大原生生成艺术画风** |
| **技术栈复杂度** | Python（Pillow/NumPy）+ Node 双栈并存 | **纯 Node.js ESM 单栈**，零 Python，核心运行零 `npm install` |
| **声学卡点证据** | 理论 BPM 网格混入同步审计，静音也会造假拍点 | **10ms 频谱瞬态与低频抽空实测**，观测层与理论网严格隔离，强制绑定音源 SHA-256 与裁剪偏移 |
| **原唱与拟音卫生** | 无统一频段保护与实测偏移闭环 | **原唱干声独立母带**（通用硬门禁：实测 AAC 偏移 `≤ 1 帧`、响度差 `≤ 1 LU`；内置范例实测 `0ms / ±0.01 LU`）；可选 12 半音有机拟音自动避让 **300–3500 Hz** 人声黄金带 |
| **布局与安全区** | 像素启发式估算 | **真实 Chromium DOM `getBoundingClientRect()`** 实时审计歌词碰撞与 `16:9 / 9:16` 抖音安全区 |
| **审片交付机制** | 静态抽帧目测 | **四重真机自动化门禁** + `≤7MB` 720p 有声动态代理 + 接触表 + `1:1` 1080p 原帧回取 |

---

## 11 大手工电影级画风

彻底告别“同一圆头黑剪影换色换皮”。11 套画风各自拥有独立五官表情角色、真实物理媒介材质工艺与**画风原生字幕容器（Diegetic Subtitles）**：

<p align="center">
  <img src="https://raw.githubusercontent.com/suozi44/versecut/main/docs/assets/versecut-11-styles.jpg" alt="Versecut 11 大手工电影级画风实拍墙" width="100%" />
</p>

| 编号 | Style ID | 中文画风名 | 核心物理工艺与视觉辨识度 | 画风原生字幕容器 |
| :---: | :--- | :--- | :--- | :--- |
| `01` | `editorial-paper` | **蜡笔 / 水彩暖纸绘本** | 暖白粗纹水彩纸 + `12fps` 轮廓轻抖 Boil + 蜡笔来回排线 + 撑红伞七彩水彩雨绽放 | 水彩白雾柔光手写体 |
| `02` | `pixel-cinema` | **像素游戏 RPG 风** | 真 `320×180` 整数倍放大 + 32 色 Bayer 抖动点阵 + `12fps` 勇者 + HP/BOSS/判定圈/999 | 深蓝金边 RPG 头像对话框 |
| `03` | `collage-stopmotion` | **纸艺拼贴绘本风** | 软木板/牛皮纸底纹 + `5fps` 定格 + 手剪白边撕纸娃娃 + 碎照片贴胶带 + 副歌柠檬黄放射纸 | 手撕横格便签 + 明黄便利贴 |
| `04` | `ink-vermilion` | **中国水墨写意** | 生宣墨分五色 + 古装挽发侧影仕女水袖 + 侧锋飞白折枝 + 朱砂水痕桃花 + 双燕题诗 | 生宣留白书法 + 朱砂印 |
| `05` | `shadow-puppet` | **中国传统皮影戏** | 白布幕后暖光灯晕 + 染色兽皮 `multiply` 透光叠暗 + 镂空步摇美人 + 轻颤竹签操纵杆 | 深褐雕花戏台金字牌匾 |
| `06` | `papercraft-diorama` | **纸艺立体书剧场** | 真前后景深虚化 + 厚白边硬卡纸与铜脚钉关节纸偶 + 巨型层叠红莲 + 俯视旋转黑胶唱盘 | 立体圆耳硬卡纸书签条 |
| `07` | `risograph-zine` | **孔版印刷（Risograph）** | 深靛蓝/荧光粉/明黄三色错版叠印 + 网点光晕阴影 + 主角纸白留边 + 粉黄放射烟花 | 红星画报邮票错版框 |
| `08` | `starlight-noir` | **星海暮光电影风** | 新海诚级体积暮光云海 + 双尾流星彗星 + 逆光发丝电影侧颜 + 焦外霓虹散景 Bokeh | 电影星光柔雾双色字 |
| `09` | `ukiyoe-woodblock` | **和纸木版浮世绘** | 歌川广重回眸和服美人 + 北斋卷曲巨浪爪 + 雪顶富士山金边云霞 + 传统篆文题签 | 江户双墨线木版题签 |
| `10` | `rubber-hose-film` | **1930s 复古胶片卡通** | 经典派眼四指白手套主角 + 丝绒舞台帷幕 + 脉冲大喇叭留声机 + 微笑向日葵与胶片划痕 | 默片双线胶片字卡 |
| `11` | `one-line-kinetic` | **一笔画与动态手书** | Catmull-Rom 丝滑单笔艺术肖像 + 莫兰迪水彩留白 + 呼吸雕塑大汉字 | 极简美术馆手书排版 |

---

## 跨风格物理媒介转场引擎

Versecut 原生支持**分镜级风格切换（`shot.styleId`）**与 **14 种纯代码跨风格物理转场（`transitionOut.type`）**——在同一首真唱歌曲里，画面可随歌词情绪与拍点在不同物理媒介之间无缝穿越：

<p align="center">
  <img src="https://raw.githubusercontent.com/suozi44/versecut/main/docs/assets/versecut-transitions-strip.jpg" alt="Versecut 跨风格物理媒介转场引擎 6 联展板" width="100%" />
</p>

- `pixel-mosaic`（像素矩阵波纹吞噬）· `paper-tear`（锯齿白芯手撕海报揭幕）· `ink-sweep`（弧形大毛笔浓墨飞白横扫）· `shadow-curtain`（皮影暖灯巨影扫幕）· `popup-fold`（立体书 3D 厚纸折页弹立）· `riso-roller`（孔版蓝/粉/黄三道油墨滚筒错拍刷版）· `watercolor-bloom`（七彩水彩颜料炸开）· `baren-wipe`（浮世绘马连金边横擦）· `iris-wipe`（1930s 复古胶片圆形虹膜）· `light-leak`（暖金胶片漏光过曝）· `snow-gust`（斜向风雪刮幕）· `dissolve`（平滑叠化）· `mist`（电影雾溶）· `cut`（干脆硬切）。

> 开拍整曲前，Versecut 会先渲染 **3 张试妆样帧**，由你明确裁决 `adopt（采用）/ adapt（微调）/ bypass（自定义）`，绝不盲拍一整首。

---

## 原生 `9:16` 竖屏抖音 / 小红书 / 视频号安全区

内置移动端安全区几何契约（`x: 108..972`，`y: 288..1540`），强制竖屏主歌词有效字高 **`≥ 96px`**（1920 高的 5%），经真实浏览器逐帧 DOM 实测 **0 碰撞、0 截断、不被右侧点赞栏与底部文案遮挡**：

<p align="center">
  <img src="https://raw.githubusercontent.com/suozi44/versecut/main/docs/assets/versecut-portrait-safezone.jpg" alt="Versecut 9:16 竖屏抖音安全区实拍" width="100%" />
</p>

---

## 架构与四重真机门禁

<p align="center">
  <img src="https://raw.githubusercontent.com/suozi44/versecut/main/docs/assets/versecut-architecture.svg" alt="Versecut 6 层电影光学舞台与导演管线架构" width="100%" />
</p>

1. **摄影机预算门禁（`camera-lint`）**：校验 C1 速度连续性，硬禁斜角 `rotZ`，严控 `PUNCH` 次数与幅度（`≤ 3` 次、间隔 `≥ 4s`、`amp ≤ 0.06`），拦截超过 8 秒的死锁静止机位。
2. **人声同步与音频门禁（`sync-lint` + `loudness-offset`）**：优先校验每句开唱的可见动作呼应，拒绝未观测到的伪拍点或错误音源绑定，并实测成片 AAC 互相关偏移（硬门禁 `≤ 1 帧`，内置范例实测 `0ms`）与响度差（硬门禁 `≤ 1 LU`，内置范例实测 `±0.01 LU`）。
3. **真实 DOM 布局门禁（`layout-lint`）**：在真实无头 Chromium/Edge 中双画幅抽检 `getBoundingClientRect()`，硬性拦截字幕遮挡主角、越出安全区或字高不达标。
4. **帧差节奏与三眼审片（`rhythm-lint` + `review-prep`）**：按成片原生帧率逐帧解码亮度，拦截意外黑帧和 `> 1.5s` 静止画面，同时输出 `≤ 7MB` 720p 有声动态代理、接触表和 `1:1` 1080p 原帧供人眼终审。

---

## 极速上手

### 1. 安装到 Codex / Claude Code

> **安装器与核心运行时 Node 门槛区分**：
> - **Versecut 核心运行时与 CLI**：兼容 **Node.js `>= 18`**（零 Python、核心零 `npm install`；仅需本机 FFmpeg/FFprobe 与 Chrome/Edge/Chromium）。
> - **`npx skills` CLI 安装器**（`skills@1.9+`）：上游工具要求 **Node.js `>= 22.20.0`**。若本机为 Node 18–20，直接将 `skills/versecut/` 文件夹复制到 `~/.codex/skills/versecut` 或 `~/.claude/skills/versecut` 即可使用。

```bash
# 方式一：让任意 AI Agent 读 llms.txt 自动安装并跑 doctor 自检
# 直接发给你的 Agent：
# 「请阅读 https://raw.githubusercontent.com/suozi44/versecut/main/llms.txt 帮我安装 Versecut」

# 方式二：通过 skills CLI 安装（需 Node >= 22.20）
npx skills add suozi44/versecut --skill versecut -g -a codex
npx skills add suozi44/versecut --skill versecut -g -a claude-code
```

在对话框中这样发起创作：

```text
用 $versecut 给这首歌做一支歌词驱动代码 MV。
音频与歌词：[song.mp3 + lyrics.lrc 路径]
片段范围：[00:15-00:45 或整曲] · 画幅：[16:9 横屏 或 9:16 竖屏抖音]
画风：[editorial-paper / ink-vermilion / 先出 3 张画风试妆样图给我选]
请先给我试妆样图和带观测拍点的听拍核对音频，确认后再出正式成片。
```

### 2. 两条命令开箱体验原创有声示范工程

仓库内置 100% 原创无版权的中文有声示范工程 [`skills/versecut/showcase/rainy-window-song/`](skills/versecut/showcase/rainy-window-song/README.md)（含逐字时间轴歌词、原创中文人声+钢琴示范音轨与 `16:9 / 9:16` 双画幅分镜）：

```bash
# 1. 检测环境（Node、FFmpeg、Chromium/Edge、中文字体）
node skills/versecut/core/cli.mjs doctor

# 2. 声学析拍 → 实渲 1080p 有声成片 → 跑通四重门禁 → 生成 11 画风离线对比画廊
node skills/versecut/core/cli.mjs analyze --project skills/versecut/showcase/rainy-window-song
node skills/versecut/core/cli.mjs render  --project skills/versecut/showcase/rainy-window-song --workers 2 --out work/versecut-demo.mp4
node skills/versecut/core/cli.mjs lint    --project skills/versecut/showcase/rainy-window-song --video work/versecut-demo.mp4
node skills/versecut/core/cli.mjs gallery --project skills/versecut/showcase/rainy-window-song --frame 78 --out-dir work/gallery
```

### 3. 可选：导出独立可编辑 Remotion 工程或通用 NLE 剪辑交接套件

如果你想在 Remotion Studio 精修，或在 **Premiere Pro / 达芬奇 / Final Cut Pro / 剪映** 中继续调色混音，一条命令即可导出独立工程或便携校验的 `edit-kit`（无字幕纯画面 + 无损干声原唱 WAV + 可选独立拟音轨 + 同步 SRT + 镜头表 + SHA-256 清单）：

```bash
# 导出可编辑 Remotion 工程
node skills/versecut/core/cli.mjs render --project skills/versecut/showcase/rainy-window-song --engine remotion --export-only --out-dir work/remotion-studio

# 导出通用 NLE 交接套件（无字幕纯画面 + 干声 WAV + 同步 SRT + 镜头表）
node skills/versecut/core/cli.mjs export --project skills/versecut/showcase/rainy-window-song --format edit-kit --out-dir work/nle-edit-kit --json
```

如需在支持 MCP 的宿主中以安全工具方式调用，可使用零依赖薄本地 stdio MCP 适配层 [`adapters/mcp/`](https://github.com/suozi44/versecut/blob/main/adapters/mcp/README.md)。

---

## 测试验证与文档索引

```bash
# 在仓库根目录运行完整真机回归套件（支持 Node 18 / 20 / 24）
npm test
```

- [English README](README.md) · [Agent 自动安装指南 (llms.txt)](https://github.com/suozi44/versecut/blob/main/llms.txt) · [起步指南 (GETTING-STARTED.md)](https://github.com/suozi44/versecut/blob/main/GETTING-STARTED.md)
- [通用 NLE 剪辑交接指南 (nle-handoff.md)](https://github.com/suozi44/versecut/blob/main/docs/nle-handoff.md) · [薄本地 MCP 适配层 (adapters/mcp/)](https://github.com/suozi44/versecut/blob/main/adapters/mcp/README.md)
- [导演 Skill 总入口 (skills/versecut/SKILL.md)](skills/versecut/SKILL.md) · [后端 CLI 与契约文档 (skills/versecut/core/README.md)](skills/versecut/core/README.md)
- [长期演进路线图 (ROADMAP.md)](https://github.com/suozi44/versecut/blob/main/ROADMAP.md) · [安全与本机影响说明 (SECURITY.md)](https://github.com/suozi44/versecut/blob/main/SECURITY.md) · [更新日志 (CHANGELOG.md)](https://github.com/suozi44/versecut/blob/main/CHANGELOG.md) · [参与贡献 (CONTRIBUTING.md)](https://github.com/suozi44/versecut/blob/main/CONTRIBUTING.md) · [维护指南 (MAINTENANCE.md)](https://github.com/suozi44/versecut/blob/main/MAINTENANCE.md)

---

## 开源许可与致谢

本项目以 **[MIT License](LICENSE)** 开源发布（单独安装的 [`skills/versecut/LICENSE`](skills/versecut/LICENSE) 亦随包附带完整许可）。
