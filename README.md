<p align="center">
  <img src="https://raw.githubusercontent.com/suozi44/versecut/main/docs/assets/versecut-hero-banner.jpg" alt="Versecut — Turn every lyric into cinema, compiled in code." width="100%" />
</p>

<p align="center">
  <a href="https://suozi44.github.io/versecut/"><strong>▶ Live Audible Showcase</strong></a> &nbsp;·&nbsp;
  <a href="https://github.com/suozi44/versecut/blob/main/README.zh-CN.md"><strong>简体中文</strong></a> &nbsp;·&nbsp;
  <a href="https://www.npmjs.com/package/versecut">npm</a> &nbsp;·&nbsp;
  <a href="https://skills.sh/suozi44/versecut/versecut">skills.sh</a> &nbsp;·&nbsp;
  <a href="https://github.com/suozi44/versecut/blob/main/docs/README.md">Docs</a>
</p>

<p align="center">
  <a href="https://github.com/suozi44/versecut/actions/workflows/ci.yml"><img src="https://github.com/suozi44/versecut/actions/workflows/ci.yml/badge.svg" alt="Versecut CI" /></a>
  <img src="https://img.shields.io/badge/version-3.0.0-C8442F?style=flat-square" alt="Version 3.0.0" />
  <img src="https://img.shields.io/badge/license-MIT-6A9BCC?style=flat-square" alt="MIT License" />
  <img src="https://img.shields.io/badge/Node%2018%2B-Zero%20Python%20%7C%20Zero%20Core%20npm-587042?style=flat-square" alt="Zero Python / Zero Core npm" />
  <img src="https://img.shields.io/badge/hosts-Claude%20Code%20%7C%20Codex%20%7C%20Cursor%20%7C%20Gemini%20%7C%20MCP-141413?style=flat-square" alt="Multi-Host" />
</p>

---

**Versecut (词镜)** is an open-source Agent Skill and pure Node.js 18+ CLI that compiles **lyrics + audio** into deterministic, beat-synced `16:9` & `9:16` music videos — with **zero AI video gacha, zero Python, and zero core `npm install` dependencies**.

> **Vocal-first cinema, never a generic visualizer.** Every shot obeys `Lyrics → Plain Meaning → Concrete Hero Action → Observed 10ms Beats → Dry-Vocal Master`, verified by 4 automated Chromium/FFmpeg QA gates.

## Quick Install

```bash
# 1. Install as an Agent Skill (Claude Code · Codex · Cursor · Gemini CLI)
npx skills add suozi44/versecut

# 2. Or run the CLI directly via npm
npx versecut doctor

# 3. Or paste into any AI Agent:
# "Install Versecut for me by reading https://raw.githubusercontent.com/suozi44/versecut/main/llms.txt"
```

*Requires local **Node.js ≥ 18**, **FFmpeg / FFprobe**, and **Chrome / Edge / Chromium** (100% offline rendering).*

---

## 11 Handcrafted Native Art Styles & Physical Media Transitions

Zero recycled stick-figure templates and zero stock video overlays. Every style ships a distinct physical craft surface, bespoke character animation, and a diegetic subtitle carrier (`editorial-paper`, `pixel-cinema`, `collage-stopmotion`, `ink-vermilion`, `shadow-puppet`, `papercraft-diorama`, `risograph-zine`, `starlight-noir`, `ukiyoe-woodblock`, `rubber-hose-film`, `one-line-kinetic`), connected via **11 physical media transitions + 3 editorial transitions (`dissolve`, `mist`, `cut`)**.

<p align="center">
  <img src="https://raw.githubusercontent.com/suozi44/versecut/main/docs/assets/versecut-11-styles.jpg" alt="Versecut 11 Handcrafted Native Art Styles" width="100%" />
</p>

---

## Built for Real Production Loops

- **Real Acoustic Beat-Sync & Dry-Vocal Hygiene:** 10ms observed onset/dropout extraction bound to audio SHA-256; independent dry-vocal master (`≤ 1 frame` AAC sync gate, `≤ 1 LU` loudness gate); opt-in harmonic foley ducking 300–3500 Hz.
- **4 Automated QA Gates:** Camera C1 continuity (`camera-lint`), acoustic/lyric alignment (`sync-lint`), real Chromium DOM `16:9` & `9:16` safe-zone collision checks (`layout-lint`), and native-rate frame rhythm audit (`rhythm-lint`).
- **Interactive Frame Review (`versecut preview`):** Pause on any frame, anchor shot/lyric/transition feedback into `review-plan.v1.json`, and let your agent patch surgically without re-rendering from scratch.
- **Universal NLE Handoff (`versecut export --format edit-kit`):** Exports a clean `--no-subtitles` H.264 BT.709 video plate, lossless dry vocal WAV, optional isolated foley stem, synchronized SRT, shot sheet, and portable SHA-256 manifest for DaVinci Resolve, Premiere Pro, Final Cut Pro, or CapCut / Jianying.
- **Two Starter Showcases:** Bundled 46s original Chinese vocal track ([`skills/versecut/showcase/rainy-window-song/`](skills/versecut/showcase/rainy-window-song/README.md)) and a fast 128 BPM English example ([`examples/midnight-express-en/`](https://github.com/suozi44/versecut/blob/main/examples/midnight-express-en/README.md)).

## 30-Second Local Demo

```bash
versecut preview --project skills/versecut/showcase/rainy-window-song
versecut render  --project skills/versecut/showcase/rainy-window-song --clip 19.0:46.0 --out work/demo.mp4
versecut export  --project skills/versecut/showcase/rainy-window-song --format edit-kit --out-dir work/edit-kit
```

---

## Documentation

| Topic | Link |
| :--- | :--- |
| **Live Bilingual Showcase** | [suozi44.github.io/versecut](https://suozi44.github.io/versecut/) |
| **Getting Started & Full Workflow** | [docs/getting-started.md](https://github.com/suozi44/versecut/blob/main/docs/getting-started.md) |
| **Universal NLE Handoff (`edit-kit`)** | [docs/nle-handoff.md](https://github.com/suozi44/versecut/blob/main/docs/nle-handoff.md) |
| **Director Skill & CLI Reference** | [SKILL.md](skills/versecut/SKILL.md) · [Core CLI Manual](skills/versecut/core/README.md) |
| **Optional Local stdio MCP Adapter** | [adapters/mcp/README.md](https://github.com/suozi44/versecut/blob/main/adapters/mcp/README.md) |
| **Architecture, Roadmap & Governance** | [Development](https://github.com/suozi44/versecut/blob/main/docs/development.md) · [Roadmap](https://github.com/suozi44/versecut/blob/main/docs/roadmap.md) · [Contributing](https://github.com/suozi44/versecut/blob/main/.github/CONTRIBUTING.md) · [Security](https://github.com/suozi44/versecut/blob/main/.github/SECURITY.md) · [Changelog](https://github.com/suozi44/versecut/blob/main/CHANGELOG.md) |

---

## License

Released under the **[MIT License](LICENSE)** (also bundled in [`skills/versecut/LICENSE`](skills/versecut/LICENSE)).
