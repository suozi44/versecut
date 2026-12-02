# 三眼闭环审片手册、交互式修改单与 5 大返工速查

> **核心原则**：任何单眼检查都有盲区——机器门禁证明“工程合规”，1:1 原帧证明“人物与质感过关”，有声动态代理证明“节奏、卡点与情绪真的成立”。三眼全过才交付；进入修改轮次时，优先用交互式审片台产出结构化 `review-plan.v1.json` 精准定位返工，不靠模糊口头返工盲改全片。

## 1. 一键生成三眼审片包

```bash
node <skill>/core/cli.mjs lint --storyboard storyboard.v3.json --beats beat-events.v3.json --video out/final.mp4 --json
node <skill>/core/cli.mjs review --video out/final.mp4 --storyboard storyboard.v3.json --out-dir review
```

产物清单：
1. `review/lint-report.json`（第一眼 · 四项机器硬门禁：运镜、节拍/偏移、真实 DOM 防遮挡与字高、帧差节奏与黑帧）
2. `review/contact-every.jpg`（每 0.5s 全片总览）+ `review/contact-lyrics.jpg`（每句歌词刚出现那一帧，配合去字幕盲测）+ `review/contact-cuts.jpg`（转场前后 0.6s 逐帧条）
3. `review/stills/*.png`（第二眼 · 4–6 张 1:1 全分辨率原图：肉眼细看人物比例、线宽、字边缘、材质颗粒与安全区）
4. `review/review-proxy.mp4`（第三眼 · ≤7MB 有声 720p 动态代理，供多模态模型直接听声看片或用户秒传预览）

## 2. 交付前必过的 8 条终检线

- [ ] **去字幕盲测通过**：盖住歌词带，普通人看 `contact-lyrics.jpg` 能说出主角在做什么、情绪怎么走。
- [ ] **非幻灯片且有呼吸**：无 >1.5s 近静止死画段，同时关键情绪/尾句落定后有 0.5–1.5s 完整停留。
- [ ] **副歌近景升级**：副歌至少有一个镜头明显比主歌更近、光影与强调色更饱满。
- [ ] **无穿帮与遮挡**：`layout-lint` 0 碰撞；歌词不挡脸、不压主角手部道具；9:16 竖屏避开底部 380px 与右侧 108px。
- [ ] **卡点稳而不晃**：转场与重音动作落在观测拍点 ±1–2 帧内，无逐拍全屏乱抖，PUNCH ≤3 次。
- [ ] **材质与光学干净**：无四周露黑边、无意外全黑帧、暗底无全宽黑条、FX 颗粒与柔光未稀释字幕清晰度。
- [ ] **人声清澈响度准**：原唱清晰无掩蔽，成片响度差原曲 ≤1 dB，实测 AAC 输出偏移已校准，片尾无爆音咔哒。
- [ ] **首尾温柔体面**：第一帧不是空白黑屏，最后一帧温柔收束在画风底纸/余韵中。

## 3. 最常见的 5 大返工症状与直击修法

| 症状 | 定位方式 | 根治改法 |
|---|---|---|
| **像幻灯片、拖沓** | 看 `rhythm-lint` 静止段与 `contact-every.jpg` | 压缩单镜至 2–6s；加入持续动词（走、翻页、雨落、飘带、光漫涨）+ 1.0→1.05 缓推 |
| **镜头晃、头晕** | 看 `camera-lint` 与 `review-proxy.mp4` | 删掉每拍缩放/乱晃；每镜只保留一种方向明确的慢运镜；PUNCH 压回 `0.015–0.025` 且全片 ≤3 次 |
| **观众看不懂词在演什么** | 遮住歌词看 `contact-lyrics.jpg` | 停下调特效！回到 `lyric-to-visual.md` 重写大白话意图，把抽象词拆成 2–3 步具象物理动作 |
| **高级感不够、廉价 AI 味** | 打开 `review/stills/*.png` 1:1 原图细查 | 替换纯黑纯白和赛博紫渐变；启用 6 层光学景深与纸纹颗粒；放大主角至 ≥35–45% 帧高；消除全宽黑字幕条 |
| **歌词挡脸 / 抖音被遮挡** | 查 `layout-lint` 碰撞坐标或开 `--guides` | 竖屏把主角与地面动作上提至 y≤1200，歌词锁定 y=1250–1500，长句自动折成两行 |

## 4. 交互式审片批注台与 `review-plan.v1.json` 精准返工闭环

当成片或分镜需要逐帧定向微调时，走只读审片台 + 结构化修改单闭环（`Revision` 模式）：

```bash
# 1. 启动本地只读审片台（自动绑定工程 SHA-256 与原始画幅/帧率上下文）
node <skill>/core/cli.mjs preview --project <project>

# 2. 用户在浏览器停帧标注 shot / lyric / transition / audio / global，导出 review-plan.v1.json（或一键复制给 Agent）

# 3. Agent 动工前必须先校验修改单新鲜度、目标存在性与帧号范围
node <skill>/core/cli.mjs review-plan --project <project> --input <project>/review/review-plan.v1.json --json
```

返工纪律（5 条红线）：
1. **显式资源加载失败绝不盲审**：若分镜/节拍/歌词/上下文任一显式资源失败，审片台会阻塞报错且禁用导出，绝不回退演示分镜；音频加载或解码报错也会直接标红展示。
2. **合成视图提醒**：在审片台临时切换对比画幅或强制锁画风时，导出的 `review-plan.v1.json` 仍锚定工程原始 `authored` 规格并附带 `viewWarning`，避免坐标错位。
3. **过期修改单拒不自动套用**：若 `versecut review-plan` 检测到 `storyboardSha256`、`beatsSha256`、`audioSha256` 或 `authored.aspect/range` 漂移，严禁自动按旧单改片，须先通知用户刷新审片台核对。
4. **最小手术面 + 影响面汇报**：只改修改单指定的目标及必要邻接项，交付改动说明时必须写清“改了哪些目标、影响了哪些邻接镜头/转场”。
5. **局部 `--clip` 验证不冒充全片签收**：用 `--clip` 快速局部重渲确认修法可行后，须明确标注为局部试看；全片签收前必须重新全片渲染并通过四门 `lint` 与有声 `review`。
