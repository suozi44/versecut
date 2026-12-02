# 配方卡 02 · 快节奏都市穿梭与列车奔赴（`kinetic-transit-chase`）

- **适用曲风**：快节奏都市独立流行、英文叙事快歌、电子/摇滚加速段（115–145 BPM，12–30 秒）
- **跨画风推荐**：
  - 都市印刷拼贴流：`risograph-zine` → `collage-stopmotion` → `one-line-kinetic` → `starlight-noir`
  - 复古胶片节奏流：`rubber-hose-film` → `risograph-zine` → `pixel-cinema`（`pixel-cinema` 推荐配 `wide`/`medium` 以给 RPG 对话框留足双画幅安全空间）
- **零引擎改动双曲复用验证**：
  - 范例 1（中文）：`skills/versecut/showcase/rainy-window-song/` 的 `S8 → S9 → S11`（`alley-lantern` 穿长街 → `rooftop-dawn` 飞奔高潮 → `starlight-horizon` 落定）；
  - 范例 2（英文）：`examples/midnight-express-en/` 全片 `S1 → S2 → S3 → S4`（`station-train` 月台跃上夜车 → `alley-lantern` 穿行霓虹街 → `rooftop-dawn` 冲出隧道迎晨光 → `starlight-horizon` 抵达黎明终点）。

---

## 1. 镜头序列与引擎字段映射（4 镜高动能结构）

| 镜号 | 建议时长 | `sceneType` | `framing` | `paletteMood` | `hero.action` 活演要点 | `hero.props` | `transitionOut` |
|---|---|---|---|---|---|---|---|
| S1 · 跃上夜车 | 3.5–4.5s | `station-train` | `wide` | `cold` | 旅人紧握车票奔过站台，夜车灯光掠过车窗 | `["train", "ticket", "rail"]` | `paper-tear` / `riso-roller` (`0.48–0.60s`) |
| S2 · 街巷提速 | 3.5–4.5s | `alley-lantern` | `medium` | `dusk` | 提灯快步穿过雨夜霓虹街，脚步跟紧鼓点节奏 | `["lantern", "streetlamp", "neon"]` | `pixel-mosaic` / `riso-roller` (`0.48–0.60s`) |
| S3 · 破壁冲刺 | 3.5–4.5s | `rooftop-dawn` | `closeup` | `climax` | 冲上高台迎风挥臂，逆光粒子与云海瞬间爆亮 | `["dawn", "wind", "spark"]` | `light-leak` (`0.50–0.65s`) |
| S4 · 黎明抵达 | 3.5–4.5s | `starlight-horizon` | `wide` | `warm` | 停步深呼吸俯瞰破晓天际，给强节奏留出收束余温 | `["horizon", "stars"]` | `cut` (`durSec: 0`) |

---

## 2. 快歌运镜与防晕船约束

快歌最容易犯的错是**每拍摇晃相机**。本配方把节奏感 100% 交给 **景别跳变 + 媒介转场 + `shots[].actions[]` 节点演出**，摄影机始终克制：

1. **景别交替不连重**：`wide → medium → closeup → wide`，绝不连续 3 镜同景别。
2. **开唱与强拍钉帧**：
   - 每镜 `beatAnchorSec` 严格锚定 `beat-events.v3.json` 中实测 `observed.downbeats` 或 `observed.dropHits`（落在镜内且距离开唱/切点 ≤ 0.5s）；
   - 一镜唱 2 句快词时，在 `actions[]` 写清每句开唱的 `{ "atSec": ..., "lyricId": "...", "kind": "stride" | "turn" | "leap" }`。
3. **唯一高潮 `PUNCH`**：仅当声学分析测出真实 `observed.dropHits` 时，在 S3 副歌 drop 点打 1 次克制 `PUNCH`（`punchAmp: 0.022–0.028`，`punchDur: 0.36`）；若该曲无实测 `dropHits`，改用稳健 `PUSH` 推进，绝不无据硬打 `PUNCH`。其余镜头全部使用 `TRACK` / `PUSH` / `PULL_BACK`（`z` 保持 `1.04–1.22`，零露边、零 `rotZ`）。
4. **转场时长贴近快拍**：快歌转场压缩在 `0.45–0.60s`（且遵守 `durSec <= nextShotDur * 0.6`），选用干脆利落的物理媒介切镜：`riso-roller`、`paper-tear`、`pixel-mosaic`、`light-leak`。

---

## 3. 英文快词与行级 LRC 双画幅适配要点

- **英文断词字数预算**：`9:16` 竖屏主字幕有效字高 ≥ 96px，单句英文建议控制在 **≤ 36 字符（约 5–8 个词）**，确保 `planLyricLines` 2–3 行稳稳落在 `y: 1250–1500` 安全带内不溢出。
- **行级优雅降级**：若只有可靠行级 LRC，无需伪造逐字时间；保持整句清晰入画、把切镜与 `actions[]` 对齐句首开唱与实测强拍即可通过全部四项门禁。
