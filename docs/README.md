# Versecut (词镜) · Documentation & Quickstart

End-to-end guide and documentation hub for **Versecut (词镜) v3.0.1** — pure Node.js 18+ deterministic lyric cinema with zero Python and zero core `npm install` dependencies.

## Navigation

| Document | Scope |
| :--- | :--- |
| **[README](../README.md)** · **[简体中文](../README.zh-CN.md)** | Overview, quick install, 11 styles wall, and feature summary |
| **[Getting Started (below)](#1-prerequisites)** | Local prerequisites and 4-step MV production workflow |
| **[Universal NLE Handoff (`edit-kit`)](nle-handoff.md)** | Clean subtitle-free H.264 plates, lossless dry vocals, isolated foley, and SRT for Resolve / Premiere / FCP / CapCut |
| **[Development, Architecture & Roadmap](development.md)** | Repo layout, invariants, verification suite, adding styles, and product roadmap |
| **[Director Skill (`SKILL.md`)](../skills/versecut/SKILL.md)** | Guided / Autopilot / Revision agent directing protocol |
| **[Core CLI & Schema Reference](../skills/versecut/core/README.md)** | Complete 16-command CLI manual and storyboard v3 specification |
| **[Optional Local MCP Adapter](../adapters/mcp/README.md)** | Zero-dependency workspace-confined stdio JSON-RPC 2.0 MCP server |
| **Governance** | [Contributing](../.github/CONTRIBUTING.md) · [Security](../.github/SECURITY.md) · [Changelog](../CHANGELOG.md) · [`llms.txt`](../llms.txt) |

---

## 1. Prerequisites

| Dependency | Requirement | Notes |
| :--- | :--- | :--- |
| **Node.js** | `>= 18.0.0` (core runtime & CLI) | Tested on Node 18 / 20 / 24. Upstream `npx skills` CLI requires `>= 22.20.0`. |
| **FFmpeg & FFprobe** | On `PATH` (or `FFMPEG_PATH` / `FFPROBE_PATH`) | Audio analysis, lossless dry-vocal muxing, H.264 BT.709 encode, and review proxies. |
| **Chrome / Edge / Chromium** | System browser (or `CHROME_PATH`) | Driven via native loopback WebSocket CDP — no Playwright/Puppeteer download required. |
| **CJK Fonts** | System serif/sans CJK fonts | On Linux CI, install `fonts-noto-cjk`; Windows and macOS work out of the box. |

Verify your environment in one command:

```bash
npx versecut doctor
```

*For offline or Node 18–20 setups without `npx skills`, copy the self-contained [`skills/versecut/`](../skills/versecut/) folder into `~/.claude/skills/versecut` or `~/.codex/skills/versecut`.*

---

## 2. Directing Your First Lyric MV (4 Steps)

### Step 1: Initialize a Vocal-First Project

```bash
versecut init \
  --project work/my-mv \
  --audio path/to/song.ogg \
  --lyrics path/to/lyrics.lrc \
  --title "Rainy Window" \
  --start 15 \
  --duration 25 \
  --aspect 16:9 \
  --style editorial-paper
```

### Step 2: Extract Real Acoustic Beat Evidence

```bash
versecut analyze --project work/my-mv
versecut beat-click --project work/my-mv --out work/my-mv/beat-check.wav
```

Listen to `beat-check.wav` to verify observed hits align with the vocals and drums (`--grid` is opt-in theoretical reference only).

### Step 3: Audition Styles & Interactive Frame Review

```bash
versecut validate --project work/my-mv
versecut gallery  --project work/my-mv --out-dir work/my-mv/gallery
versecut preview  --project work/my-mv
```

In `versecut preview`, pause on any frame, pin shot/lyric/transition notes, export `review-plan.v1.json`, and validate it with `versecut review-plan --project work/my-mv --input work/my-mv/review-plan.v1.json`.

### Step 4: Render 1080p Master, Run 4 QA Gates & Export NLE Edit-Kit

```bash
# Fast preview clip
versecut render --project work/my-mv --clip 0:8 --out work/my-mv/preview.mp4

# Full 1080p BT.709 AAC master with 2 workers & checkpoint resume
versecut render --project work/my-mv --workers 2 --out work/my-mv/master.mp4

# Run Camera + Sync + Real DOM Layout (16:9 & 9:16) + Rhythm gates
versecut lint --project work/my-mv --video work/my-mv/master.mp4 --out work/my-mv/gates.json

# Export portable NLE edit-kit (clean no-subtitles plate + dry vocal WAV + foley + SRT)
versecut export --project work/my-mv --format edit-kit --out-dir work/my-mv/edit-kit
```
