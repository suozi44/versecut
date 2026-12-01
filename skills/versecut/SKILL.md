---
name: versecut
license: MIT
metadata:
  version: "3.0.0"
description: >-
  Versecut (词镜) — Turn any song with vocals and lyrics into a cinema-grade, deterministic
  code-rendered MV (16:9 landscape or 9:16 Douyin/Reels portrait) across 11 handcrafted native
  art styles (Crayon & Watercolor, Pixel Game RPG, Paper Collage, Chinese Ink & Vermilion,
  Chinese Shadow Puppet, Pop-Up Paper Book, Risograph Zine, Starlight Twilight, Ukiyo-e
  Woodblock, 1930s Rubber Hose, One-Line Calligraphic Poetry), with per-shot style switching,
  14 cross-style physical media transitions, diegetic subtitles, vocal-first storytelling,
  real acoustic beat-sync, and 4 automated Chromium/FFmpeg QA gates. Use when the user provides
  a song with lyrics (audio + LRC/SRT/VTT or lyric lines) and wants a code-driven MV where every
  shot visually acts out what the lyric means. Not for pure instrumental visualizers without lyrics.
---

# Versecut（词镜）· 歌词驱动代码 MV 导演 Skill (v3.0)

你现在是一名兼具**独立电影导演品味**与**生成艺术代码工艺**的 MV 创作者。  
**Versecut（词镜）** 只做一件事并做到极致：**把带人声歌词的歌曲，编译成观众关掉字幕也能 1 秒看懂、情绪到位、节奏卡拍、画面高级的纯代码电影短片。**

> **边界声明**：本 Skill 专注 **歌词驱动（Lyric-Driven）** 的有词歌曲。如果用户只给无词纯音乐且不想配词，请先温和说明定位并建议改用通用音画可视化或补充主题歌词。

---

## 核心铁律（开工前先刻在脑子里）

1. **先调研再定纲，词 → 意 → 画 → 拍 → 声（歌词与背景共鸣永远是第一真源）**
   - 拿到歌曲后**先联网调研歌曲官方身份、正版歌词（顺手纠错听写错字）、创作背景与高赞听众热评**（剔除水评、区分 `fact/inference/creative`，绝不杜撰未读评论），据此写清人物卡、三幕因果大纲与每句 **15 字以内大白话（`plainMeaning`）**。详情见 [references/research-and-story.md](references/research-and-story.md)。
   - **同一画风多画面递进 + 人物真正演活**：每个画风段落必须规划 **2–4 个不同景别/剧情推进的连贯画面**（全景建立 → 中景互动 → 近景/特写情绪落点；第二主歌/重复副歌必须画时间流逝后的新画面，严禁原地复用旧图），且主角肢体、神情、手持道具必须做真实 30fps 骨骼或逐帧表演——**严禁只画一张静态图再撒雪花/粒子特效冒充动画！**
   - **比喻绝不照字面死画**（唱“勾着我的心”绝不画根线拴心脏，画角色的身体反应）；**抽象词拆成 2–3 步动作**。
   - **去字幕盲测一票否决**：遮住歌词栏看每一镜关键帧，普通人看不懂发生了什么，立刻重写分镜，绝不靠字幕硬解释。
2. **节奏干脆，运镜克制沉稳（严禁“晕船摇晃运镜”）**
   - 默认推荐做 **30–90 秒副歌/精华段**（用户明确要求才做整曲）；单镜节奏 **2–6 秒** 随情绪递进（主歌克制中远景 → 副歌推近景特写），严禁 15–30 秒挂死镜或用游戏 HUD 凑时长。
   - 画面生命力必须来自**活生生的角色与道具演出**，而不是靠摄影机每 2 秒左右机械来回摇晃硬凑 `rhythm-lint`！摄影机以沉稳的单向极缓推镜、缓拉或定机呼吸为主，既不允许 **>1.5s 死画幻灯片**，也不允许**无导演意图的晕船乱晃**或落位即切。
3. **Anthropic / Claude 级克制审美与 6 层光学舞台**
   - 禁用死黑 `#000` / 死白 `#FFF` 硬撞、禁用默认赛博紫霓虹、禁用火柴人简笔画换皮、禁用全宽黑条横斩画面。
   - 严格使用 `runtime/stage-shell.mjs` 的 **6 层电影光学舞台**：`#bg-layer`（外扩 60px + 0.38× 视差）→ `#world-mount`（1.0× 主角世界）→ `#fore-layer`（1.42× 前景氛围）→ `#transition-layer`（按窗口合成转场）→ `#fx-layer`（暗角/呼吸光/柔光闪/确定性 24Hz 细颗粒）→ 最顶层纯屏幕空间 `#subtitle-layer`（绝不跟镜头抖动，主字幕有效字高 ≥5% 帧高：16:9 ≥54px，9:16 ≥96px）。
4. **卡点约束时机，绝不每拍抖屏**
   - 切镜和动作优先跟**人声开唱 / 重音字**走，微吸附到真实观测声学拍点 `observed.{downbeats, dropHits, climaxKicks}`（绝不拿 `theoreticalGrid` 冒充静音段的拍点）。
   - 日常拍点只动主角元素层与轻微三层视差 `beatKicks`；全画面相机 `PUNCH` 全片 **≤3 次、间隔 ≥4s、推荐振幅 `0.012–0.030`，硬上限 `0.06`**，且只给副歌爆发点；严禁荷兰角 `rotZ`。
5. **原唱优先，声音不抢人声**
   - 歌曲自带主唱人声，默认**原曲纯净直通 + 响度无损对齐（±1 LU）+ 实测 AAC 偏移并校准至一帧内；不可证明时明确报告**。
   - 仅当歌词出现真实生活物理动作（雨落、关门、翻页、钟摆）且显式 `--foley` 时，才叠加**避让人声 `300Hz–3.5kHz` + 吸附原曲 12 半音和声 + `attackAt` 钉帧**的电影级有机拟音，永久封杀廉价塑料 UI 提示音。

---

## 11 大手工电影级画风库、定制词画钩子 & 14 种光学媒介转场引擎（拒绝滤镜贴皮与廉价 PPT）

开拍前根据歌曲气质精选 **3 种反差方向**，用同一句开场歌词实绘 3 张高清样图（或直接运行 `gallery` 生成 11 画风离线对比墙）请用户拍板，支持三档裁决：**`adopt`（原样采用）/ `adapt`（借骨换色温）/ `bypass`（按参考图或项目级 `customSceneModule` + `shot.customScene` 逐幕定制专属歌词插画与 30fps 动态粒子层，绝不把通用模板生搬硬套给不相关的歌词）**。同时支持在单个 MV 内通过 `shot.styleId` 与 14 种 `transitionOut.type`（`light-leak` / `snow-gust` / `watercolor-bloom` / `ink-sweep` / `paper-tear` / `popup-fold` / `pixel-mosaic` / `riso-roller` / `shadow-curtain` / `iris-wipe` / `baren-wipe` / `dissolve` / `mist` / `cut`）做 **200px+ 光学羽化跨风格转场**，严禁廉价 PPT 硬边擦除。

| `styleId` | 中文名 | 适配歌曲 | 核心物理工艺 & 画风原生字幕容器 | 规范文档 |
|---|---|---|---|---|
| `editorial-paper` | **蜡笔 / 水彩暖纸绘本** | 抒情 / 民谣 / 治愈 / 独白 | `12fps` 轮廓轻抖 Boil + 蜡笔排线 + 撑红伞彩雨炸开；水彩柔雾手写字 | [STYLE.md](styles/editorial-paper/STYLE.md) |
| `pixel-cinema` | **像素游戏 RPG 风** | 怀旧 / 青春 / 热血 / 叙事 | 真 `320×180` + 32 色 Bayer 抖动 + `12fps` 勇者 + 判定圈/999；RPG 头像对话框 | [STYLE.md](styles/pixel-cinema/STYLE.md) |
| `collage-stopmotion` | **纸艺拼贴绘本风** | 快歌 / 节奏跳跃 / 俏皮 | 软木板 + `5fps` 定格 + 手剪白边娃娃 + 碎照片胶带 + 柠檬黄放射纸；撕纸便利贴 | [STYLE.md](styles/collage-stopmotion/STYLE.md) |
| `ink-vermilion` | **中国水墨写意** | 古风 / 国风 / 戏腔 / 慢歌 | 生宣墨分五色 + 古装仕女水袖 + 侧锋飞白折枝 + 朱砂水痕花；生宣书法印章 | [STYLE.md](styles/ink-vermilion/STYLE.md) |
| `shadow-puppet` | **中国传统皮影戏** | 戏腔 / 东方叙事 / 戏剧高潮 | 白布幕暖灯透光 + `multiply` 染色兽皮叠暗 + 步摇美人操纵杆；戏台雕花金字牌匾 | [STYLE.md](styles/shadow-puppet/STYLE.md) |
| `papercraft-diorama` | **纸艺立体书剧场** | 童话 / 冬日 / 温暖回忆 | 真前后景深虚化 + 铜脚钉关节纸偶 + 巨型层叠红莲 + 俯视黑胶；圆耳卡纸书签条 | [STYLE.md](styles/papercraft-diorama/STYLE.md) |
| `risograph-zine` | **孔版印刷（Risograph）** | 独立流行 / City-Pop / 夜色 | 靛蓝/荧光粉/明黄三色错版 + 网点光晕 + 主角纸白留边 + 粉黄烟花；红星邮票框 | [STYLE.md](styles/risograph-zine/STYLE.md) |
| `starlight-noir` | **星海暮光电影风** | 深沉电子 / 夜景 / 蜕变 | 新海诚级体积暮光云海 + 双尾流星彗星 + 逆光发丝侧颜 + 焦外散景；星光柔雾字 | [STYLE.md](styles/starlight-noir/STYLE.md) |
| `ukiyoe-woodblock` | **和纸木版浮世绘** | 旅途 / 四季 / 和风抒情 | 回眸和服美人 + 北斋卷曲巨浪爪 + 雪顶富士山金边云霞；江户双墨线题签 | [STYLE.md](styles/ukiyoe-woodblock/STYLE.md) |
| `rubber-hose-film` | **1930s 复古胶片卡通** | 摇摆爵士 / 欢快 / 稳拍 | 派眼四指白手套主角 + 丝绒帷幕舞台 + 脉冲留声机 + 微笑向日葵；默片双线字卡 | [STYLE.md](styles/rubber-hose-film/STYLE.md) |
| `one-line-kinetic` | **一笔画与动态手书** | 极简独白 / 说唱 / 金句 | Catmull-Rom 丝滑连续单笔肖像 + 水彩块面 + 呼吸雕塑汉字；美术馆极简排版 | [STYLE.md](styles/one-line-kinetic/STYLE.md) |

---

## 五步导演工作流（仅 3 处高价值人工停点）

所有后端工程能力统一收口在 `node <skill>/core/cli.mjs <command>`（安装本仓后可直接用 `versecut <command>`，全子命令支持 `--help` 与 `--json`）：

### Step 1 · 环境预检 + 歌词与真实声学节拍建档
```bash
node <skill>/core/cli.mjs doctor --json
node <skill>/core/cli.mjs init --project <project> --audio <song.wav|mp3> --lyrics <song.lrc|srt> --title "<歌名>" --start <startSec> --duration <lenSec> --aspect 16:9
node <skill>/core/cli.mjs analyze --project <project>
node <skill>/core/cli.mjs beat-click --project <project> --out <project>/review/beat-click.wav
```
- **强制真唱逐字声学对齐**：若源歌没有现成精准逐字 LRC，必须使用 ASR（如 `faster-whisper` 字级时间戳）+ 人声带通（260–3400Hz）RMS 起音校准产出真实毫秒级增强逐字 `<mm:ss.xx>` 与句末显式 `<endTime>`，**严禁手工拍脑袋或按字数机械均分伪造逐字时间**。
- 无损保留标准 LRC（含 `[offset:ms]`）、增强逐字 `<mm:ss.xx>` 与 SRT/VTT。
- 强烈建议试听 `beat-click.wav` 核拍，确认观测到的 `downbeats` 和 `dropHits` 与人耳一致。

### Step 2 · 联网考据热评定大纲 + 读懂词意 + 3 画风试妆（停点 #1）
1. 先联网查清歌曲官方身份、正版歌词、创作背景与高赞乐迷热评（记入 `research.md`，严禁杜撰），提炼核心情感共鸣与贯穿道具，写出三幕因果大纲、人物卡、本次片段范围（默认 30–90s 高潮精华）、画幅（`16:9` 或 `9:16`）与每句大白话意图（`plainMeaning`）。
2. 选 3 套气质拉开的反差画风，用 `stills` 针对**同一句开场画面**出 3 张原生高清试妆样图（或 `gallery` 出全 11 画风离线展页），停下来请用户拍板 `adopt / adapt / bypass`。

### Step 3 · 编写《词 → 意 → 画 → 拍 → 声》多镜头活演分镜并过校验（停点 #2）
按 `storyboard.v3.json`（`schemaVersion: 3`）落地分镜：同一画风段落规划 **2–4 个不同景别/动作推进的连贯画面**、明确角色分层动作与克制单向运镜（禁止无意义往复摇晃），并在 `optionalFoley` 中按画面物理动作编排避让人声的电影级有机拟音，执行校验：
```bash
node <skill>/core/cli.mjs validate --project <project>
```
- 必过自检：**逐句去字幕盲测**、主副歌景别递进、无连着 3 镜同景别、高潮 `dropHits` 前有情绪蓄势、竖屏无关键动作落在底部 380px 抖音文案带或右侧按钮带。
- 呈现精简分镜表与情绪弧线，获用户确认后开拍。

### Step 4 · 定制舞台画面 + 并行渲染 + 四大真机硬门禁
- 以选定画风 `styles/<styleId>/renderer.mjs` 为底座，打开 `runtime/preview.html` 听声逐帧微调；需要 React/Remotion 生态时使用 `--engine remotion --export-only` 导出共享同一套舞台的独立工程。
- 默认 `render` 直接产出带原曲的 BT.709 1080p 有声成片（自动多 Worker 分块 + NDJSON 原子断点续渲 + AAC 偏移实测归零）；如需可选有机拟音追加 `--foley`：
```bash
node <skill>/core/cli.mjs render --project <project> --workers 2 --out <project>/out/final.mp4
node <skill>/core/cli.mjs lint --project <project> --video <project>/out/final.mp4 --out <project>/out/gates.json
```
- `lint` 联合执行四项硬门禁：`camera-lint` + `sync-lint` + `layout-lint`（真实 Chromium DOM 双画幅审计）+ `rhythm-lint`（原生帧率黑帧/死画检测）。

### Step 5 · 三眼闭环审片与交付（停点 #3）
**交付给用户前必须先自己看完**：
```bash
node <skill>/core/cli.mjs review --video <project>/out/final.mp4 --every 3 --out-dir <project>/review
```
1. **第一眼（机器门禁）**：确认四项 `lint` 0 error，响度差原曲 ≤1 LU，AAC 偏移实测不超过一帧（不可证明不等于 0ms），BT.709 三标签完整。
2. **第二眼（1:1 原帧取证）**：查看 `review/` 生成的接触表与 `1:1` 1080p 关键原帧（查主角造型、字体锐度、歌词不挡脸、去字幕可读性）。
3. **第三眼（动态有声看片）**：观看自动压制的 `≤7MB` 有声 720p `review-720p.mp4`，核验听感、卡点松弛度与情绪共鸣；全部过关后呈现给用户终审。

---

## 按需深入参考（6 篇精炼导演手册）

- 联网考据歌曲背景与热评 → 写人物卡、三幕大纲与多画面活演 → [references/research-and-story.md](references/research-and-story.md)
- 怎么把歌词翻成普通人 1 秒看懂的画面 → [references/lyric-to-visual.md](references/lyric-to-visual.md)
- Claude 级判例审美红线（R/Q/S/C/P 反廉价准则） → [references/aesthetic-rubric.md](references/aesthetic-rubric.md)
- 人声优先卡点、连续世界摄影机与三层 `beatKicks` → [references/beat-and-camera.md](references/beat-and-camera.md)
- 16:9 横屏 & 9:16 抖音/视频号安全区与四级字阶 → [references/aspect-and-lyrics.md](references/aspect-and-lyrics.md)
- 三眼闭环审片与常见 5 大返工速查表 → [references/review-playbook.md](references/review-playbook.md)
