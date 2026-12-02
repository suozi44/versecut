<p align="center">
  <img src="https://raw.githubusercontent.com/suozi44/versecut/main/docs/assets/versecut-hero-banner.jpg" alt="Versecut 词镜 — 把每一句歌词，编译成电影" width="100%" />
</p>

<p align="center">
  <a href="https://suozi44.github.io/versecut/"><strong>▶ 在线有声双画幅展映</strong></a> &nbsp;·&nbsp;
  <a href="https://github.com/suozi44/versecut/blob/main/README.md"><strong>English</strong></a> &nbsp;·&nbsp;
  <a href="https://www.npmjs.com/package/versecut">npm</a> &nbsp;·&nbsp;
  <a href="https://skills.sh/suozi44/versecut/versecut">skills.sh</a> &nbsp;·&nbsp;
  <a href="https://github.com/suozi44/versecut/blob/main/docs/README.md">完整文档</a>
</p>

<p align="center">
  <a href="https://github.com/suozi44/versecut/actions/workflows/ci.yml"><img src="https://github.com/suozi44/versecut/actions/workflows/ci.yml/badge.svg" alt="Versecut CI" /></a>
  <img src="https://img.shields.io/badge/version-3.0.0-C8442F?style=flat-square" alt="Version 3.0.0" />
  <img src="https://img.shields.io/badge/license-MIT-6A9BCC?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/Node%2018%2B-零%20Python%20%7C%20核心零%20npm-587042?style=flat-square" alt="Zero Python / Zero Core npm" />
  <img src="https://img.shields.io/badge/hosts-Claude%20Code%20%7C%20Codex%20%7C%20Cursor%20%7C%20Gemini%20%7C%20MCP-141413?style=flat-square" alt="Multi-Host" />
</p>

---

**Versecut（词镜）** 是一个开源 Agent Skill 与纯 Node.js 18+ CLI 工具：将 **歌词 + 音频** 确定性地编译为精准踩点的 `16:9` 电影横屏与 `9:16` 抖音/小红书安全区音乐视频——**零 AI 视频抽卡、零 Python、核心零 `npm install` 依赖**。

> **人声歌词优先，绝不做通用频谱可视化。** 每一镜严格遵循 `歌词 → 白话本意 → 具象主角动作 → 实测 10ms 声学节拍 → 干人声母带`，并由 4 道真实 Chromium / FFmpeg 门禁自动验收。

## 快速安装

```bash
# 1. 一键安装为 Agent Skill（Claude Code · Codex · Cursor · Gemini CLI）
npx skills add suozi44/versecut

# 2. 或直接通过 npm 运行 CLI
npx versecut doctor

# 3. 或直接发给任意 AI Agent 自动安装：
# "Install Versecut for me by reading https://raw.githubusercontent.com/suozi44/versecut/main/llms.txt"
```

*仅需本机安装 **Node.js ≥ 18**、**FFmpeg / FFprobe** 与 **Chrome / Edge / Chromium**，全程 100% 本地离线渲染。*

---

## 11 种手工电影级原生画风与物理媒介转场

告别换皮模板与素材叠加。每种画风均拥有独立物理基底、原创角色动画与画风专属字幕容器（暖纸水彩、像素 RPG、拼贴定格、写意水墨、中国皮影、立体纸雕、孔版画报、深海星夜、木版浮世绘、1930s 复古胶片、一笔画手书），通过 **11 种物理媒介转场 + 3 种基础剪辑转场（`dissolve`、`mist`、`cut`）** 逐比特确定性衔接。

<p align="center">
  <img src="https://raw.githubusercontent.com/suozi44/versecut/main/docs/assets/versecut-11-styles.jpg" alt="Versecut 词镜 11 大原生画风" width="100%" />
</p>

---

## 为真实创作与返工闭环而建

- **真实 10ms 声学踩点与干声保护**：基于波形提取真实起音与能量跌落（SHA-256 绑定）；独立干人声母带（通用门禁 AAC 偏移 ≤ 1 帧、响度差 ≤ 1 LU）；可选避让 300–3500 Hz 人声频段的有机拟音混音。
- **4 道自动化质检门禁**：镜头连续性（`camera-lint`）、声画踩点（`sync-lint`）、真实 Chromium DOM `16:9` / `9:16` 安全区零碰撞与防孤字断行（`layout-lint`）、原生帧率防黑屏/卡帧（`rhythm-lint`）。
- **交互式帧级审片台（`versecut preview`）**：本地暂停在任意一帧留批注，生成哈希绑定的 `review-plan.v1.json`，让 Agent 精准局部返工，无需推倒重渲。
- **通用 NLE 剪辑交接包（`versecut export --format edit-kit`）**：一键导出**无字幕纯画面（`--no-subtitles`）** H.264 BT.709 视频、无损干声 WAV、独立拟音轨、同步 SRT、镜头表与便携 SHA-256 清单，直接导入剪映 / Premiere / 达芬奇 / Final Cut Pro 精剪。
- **双语双节奏示范工程**：内置 46 秒原创中文真唱《雨后窗台》（[`skills/versecut/showcase/rainy-window-song/`](skills/versecut/showcase/rainy-window-song/README.md)）与 128 BPM 英文快节奏范例（[`examples/midnight-express-en/`](https://github.com/suozi44/versecut/blob/main/examples/midnight-express-en/README.md)）。

## 30 秒本地体验

```bash
versecut preview --project skills/versecut/showcase/rainy-window-song
versecut render  --project skills/versecut/showcase/rainy-window-song --clip 19.0:46.0 --out work/demo.mp4
versecut export  --project skills/versecut/showcase/rainy-window-song --format edit-kit --out-dir work/edit-kit
```

---

## 文档导航

| 主题 | 链接 |
| :--- | :--- |
| **在线双语有声展映站** | [suozi44.github.io/versecut](https://suozi44.github.io/versecut/) |
| **快速入门与完整工作流** | [docs/getting-started.md](https://github.com/suozi44/versecut/blob/main/docs/getting-started.md) |
| **剪映 / PR / 达芬奇交接指南** | [docs/nle-handoff.md](https://github.com/suozi44/versecut/blob/main/docs/nle-handoff.md) |
| **导演 Skill 与 CLI 手册** | [SKILL.md](skills/versecut/SKILL.md) · [核心 CLI 文档](skills/versecut/core/README.md) |
| **零依赖本地 stdio MCP 适配层** | [adapters/mcp/README.md](https://github.com/suozi44/versecut/blob/main/adapters/mcp/README.md) |
| **架构、路线图与社区治理** | [开发架构](https://github.com/suozi44/versecut/blob/main/docs/development.md) · [公开路线图](https://github.com/suozi44/versecut/blob/main/docs/roadmap.md) · [贡献指南](https://github.com/suozi44/versecut/blob/main/.github/CONTRIBUTING.md) · [安全声明](https://github.com/suozi44/versecut/blob/main/.github/SECURITY.md) · [更新日志](https://github.com/suozi44/versecut/blob/main/CHANGELOG.md) |

---

## 开源许可

基于 **[MIT 协议](LICENSE)** 开源（独立技能目录 [`skills/versecut/LICENSE`](skills/versecut/LICENSE) 内含完整副本）。
