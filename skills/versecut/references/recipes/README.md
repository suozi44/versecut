# Versecut 跨画风表演与运镜配方库（Recipes）

> **设计原则**：零新 DSL、零第二渲染引擎。以下 3 套经过双画幅实战验证的配方卡，**全部直接映射到现有 `storyboard.v3.json` 标准字段**（`sceneType`、`framing`、`paletteMood`、`hero.{subject,action,props}`、`actions[]`、`beatAnchorSec`、`transitionOut`、`cameraKeys[]`），可在 11 大画风间无缝跨曲复用。

## 引擎内置 6 大叙事场景原型速查

`styles/_shared/craft.mjs` 中的 `resolveNarrativeScene(shot, shotIndex)` 原生识别以下 6 个 `sceneType`（写自定义 sceneType 时也会按 `hero.action / subject` 关键词回落匹配，或配合 `customSceneModule` 定制）：

| `sceneType` | 典型叙事语义 | 推荐搭配 `paletteMood` | 默认适用景别节奏 |
|---|---|---|---|
| `rainy-window` | 雨夜独处、隔窗凝望、微弱情绪起笔 | `cold` / `warm` | `medium` → `closeup` |
| `paper-letter` | 翻信、读字、触摸信物、记忆回闪 | `warm` | `detail` / `closeup` |
| `station-train` | 月台候车、列车驶过、告别启程、加速穿梭 | `cold` / `dusk` | `wide` → `medium` |
| `alley-lantern` | 提灯穿街、夜巷疾行、逐步贴近目标 | `warm` / `dusk` | `wide` → `medium` |
| `rooftop-dawn` | 情绪翻涌、天台迎风、破晓高潮爆发 | `climax` / `warm` | `closeup` / `medium` |
| `starlight-horizon` | 辽阔释怀、星海地平线、温柔余韵收尾 | `warm` / `dusk` | `wide` |

## 配方卡索引

1. **[quiet-to-dawn-arc.md](quiet-to-dawn-arc.md)** — **静默独处 → 信物触发 → 破晓释放**（三幕抒情/民谣/成长弧线；适用 `editorial-paper` / `ink-vermilion` / `papercraft-diorama` / `starlight-noir`）
2. **[kinetic-transit-chase.md](kinetic-transit-chase.md)** — **快节奏都市穿梭与列车奔赴**（高 BPM 英文/都市快歌叙事推进；适用 `risograph-zine` / `collage-stopmotion` / `pixel-cinema` / `rubber-hose-film` / `starlight-noir`；已同时在中文 `rainy-window-song` 加速段与英文 `midnight-express-en` 零引擎改动复用验证）
3. **[chorus-echo-progression.md](chorus-echo-progression.md)** — **重复副歌视觉递进与双画幅安全区对照**（杜绝重复段原地复用旧图，兼顾 16:9 横屏与 9:16 抖音/Reels 竖屏 `y ≤ 1200` 避障与行级歌词节奏）
