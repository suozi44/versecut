# 配方卡 01 · 静默独处 → 破晓释放（`quiet-to-dawn-arc`）

- **适用曲风**：抒情、民谣、钢琴独白、国风慢歌、从低谷走向释怀的叙事段（70–105 BPM，20–46 秒）
- **跨画风推荐**：
  - 暖系绘本流：`editorial-paper` → `papercraft-diorama` → `starlight-noir`
  - 东方意境流：`ink-vermilion` → `shadow-puppet` → `ukiyoe-woodblock`
- **去字幕盲测一句话故事**：主角先在窗边听雨沉默 → 触摸旧信物回忆触发 → 推门走向天台破晓 → 面向星海地平线安静释怀。

---

## 1. 镜头序列与引擎字段映射

| 段位 | 建议时长 | `sceneType` | `framing` | `paletteMood` | `hero.action` 活演要点 | `hero.props` | `transitionOut` |
|---|---|---|---|---|---|---|---|
| Act 1 · 建立 | 3–5s | `rainy-window` | `wide` 或 `medium` | `cold` | 靠窗凝望落雨，指尖轻触玻璃水痕 | `["window", "rain"]` | `watercolor-bloom` / `dissolve` (`0.55–0.72s`) |
| Act 1b · 触发 | 3–5s | `paper-letter` | `detail` | `warm` | 双手展开折信或翻页，微光映亮纸面 | `["letter", "paper"]` | `ink-sweep` / `popup-fold` (`0.55–0.72s`) |
| Act 2 · 奔赴 | 3–5s | `alley-lantern` | `medium` | `warm` | 提灯迈步穿街，视线转向画面前方 | `["lantern", "streetlamp"]` | `light-leak` / `dissolve` (`0.50–0.65s`) |
| Act 3 · 破晓 | 3–5s | `rooftop-dawn` | `closeup` | `climax` | 抬头迎风张开双臂，发丝与晨光齐动 | `["dawn", "cloud"]` | `light-leak` / `mist` (`0.55–0.72s`) |
| Coda · 余韵 | 2.5–4s | `starlight-horizon` | `wide` | `warm` | 驻足地平线轻呼吸，留出 0.8s 呼吸落点 | `["stars", "horizon"]` | `cut` (`durSec: 0`) |

---

## 2. 运镜与卡拍纪律（直接映射 `cameraKeys[]` 与 `beatAnchorSec`）

- **主歌稳推**：`PUSH` 从 `z: 1.04 → 1.12`，单向缓慢推进，严禁左右折返摇晃。
- **信物特写**：`TRACK` 微移 `20–40px`（`z: 1.12 → 1.16`），用主角手部动作而非剧烈缩放带动画面生命力。
- **副歌爆发（全片最多 1–2 次）**：在实测 `observed.dropHits` 或重音字处放置一次克制 `PUNCH`（`punchAmp: 0.018–0.024`，远低于 `0.06` 硬上限）。
- **静默尾句**：`beatAnchorSec: null`（无真实重拍时诚实留空），`PULL_BACK` 回落至 `z: 1.02–1.05`。

```json
{
  "cameraKeys": [
    { "t": 0.0, "x": 960, "y": 540, "z": 1.04, "type": "PUSH" },
    { "t": 4.4, "x": 945, "y": 528, "z": 1.12, "type": "TRACK" },
    { "t": 9.0, "x": 960, "y": 518, "z": 1.18, "type": "PUNCH", "punchAmp": 0.022 },
    { "t": 13.6, "x": 960, "y": 530, "z": 1.06, "type": "PULL_BACK" }
  ]
}
```

---

## 3. 16:9 & 9:16 双画幅构图检查

- **16:9（1920×1080）**：主体落在 `heroZone`（`y: 96–800`），字幕锁定 `lyricBand`（`y: 816–984`）；`tier` 推荐主歌 `l1` → 过渡 `turn` → 副歌 `hero` → 尾句 `poem`。
- **9:16（1080×1920）**：主体与信物抬高至 `y ≤ 1200`，字幕锁定 `y: 1250–1500`，完全避开底部 380px 文案区与右侧 108px 互动按钮区；用 `convertCameraKeysForAspect` 自动保中心换算，无需手工重算像素。
- **动作绑定**：若单镜横跨两句歌词，必须在 `shots[].actions` 中为第二句开唱追加 `{ "atSec": <lyricStartSec>, "lyricId": "<L2>", "kind": "accent" }`，确保 `sync-lint` 与人眼都看见明确换动。
