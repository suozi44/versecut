# Versecut (词镜) · Getting Started

Turn any song with vocals and lyrics into a deterministic, 1080p code-compiled music video in minutes — with **zero Python** and **zero core `npm install`**.

---

## 1. Prerequisites

| Dependency | Requirement | Notes |
| :--- | :--- | :--- |
| **Node.js** | `>= 18.0.0` (core runtime & CLI) | Tested on Node 18 / 20 / 24. Note: upstream `npx skills` CLI requires `>= 22.20.0`. |
| **FFmpeg & FFprobe** | On `PATH` (or `FFMPEG_PATH` / `FFPROBE_PATH`) | Used for audio analysis, lossless dry-vocal muxing, H.264 BT.709 encode, and review proxies. |
| **Chrome / Edge / Chromium** | System browser (or `CHROME_PATH`) | Driven via native loopback WebSocket CDP — no Playwright/Puppeteer download required. |
| **CJK Fonts** | System serif/sans CJK fonts | On Linux CI, install `fonts-noto-cjk`; Windows/macOS work out of the box. |

Check everything in one command:

```bash
node skills/versecut/core/cli.mjs doctor
```

---

## 2. Installation

### Option A — Ask Your Agent via `llms.txt`

Paste into Codex, Claude Code, Cursor, or any `SKILL.md`-compatible agent:

```text
Install Versecut for me by reading https://raw.githubusercontent.com/suozi44/versecut/main/llms.txt
```

### Option B — via `skills` CLI (Node `>= 22.20.0`)

```bash
npx skills add suozi44/versecut --skill versecut -g -a codex
npx skills add suozi44/versecut --skill versecut -g -a claude-code
```

### Option C — Manual Install (Node `>= 18.0.0`, Works Offline)

Copy the self-contained `skills/versecut/` folder directly into your agent's skill directory:

- **Codex**: `~/.codex/skills/versecut`
- **Claude Code**: `~/.claude/skills/versecut`

Or install the repo locally as a CLI bin (`versecut`):

```bash
git clone https://github.com/suozi44/versecut.git
cd versecut
npm link   # optional, exposes `versecut` globally
```

---

## 3. Creating Your First Lyric MV

### Step 1: Initialize a Vocal-First Project

```bash
node skills/versecut/core/cli.mjs init \
  --project work/my-mv \
  --audio path/to/song.wav \
  --lyrics path/to/lyrics.lrc \
  --title "Rainy Window" \
  --start 15 \
  --duration 25 \
  --aspect 16:9 \
  --style editorial-paper
```

### Step 2: Extract Real Acoustic Beat Evidence

```bash
node skills/versecut/core/cli.mjs analyze --project work/my-mv
node skills/versecut/core/cli.mjs beat-click --project work/my-mv --out work/my-mv/beat-check.wav
```

Listen to `beat-check.wav` to verify observed hits align with the music (`--grid` is opt-in theoretical reference only).

### Step 3: Fill Plain-Language Lyric Intent & Audition Styles

Edit `work/my-mv/storyboard.v3.json` so every lyric line states its plain meaning (`plainMeaning`), concrete protagonist action (`hero.action`), and scene type (`rainy-window`, `station-train`, `paper-letter`, `rooftop-dawn`, `alley-lantern`, or `starlight-horizon`). Then audition all 11 styles or 3 stills:

```bash
node skills/versecut/core/cli.mjs validate --project work/my-mv
node skills/versecut/core/cli.mjs gallery  --project work/my-mv --frame 60 --out-dir work/my-mv/gallery
```

Open `work/my-mv/gallery/index.html` in any browser to compare all 11 native styles side by side, or open `skills/versecut/runtime/preview.html` via a local server for live interactive scrubbing.

### Step 4: Render 1080p Master & Run All 4 QA Gates

```bash
# Fast 540p clip preview first
node skills/versecut/core/cli.mjs render --project work/my-mv --clip 0:8 --out work/my-mv/preview.mp4

# Full 1080p BT.709 AAC master with 2 workers & checkpoint resume
node skills/versecut/core/cli.mjs render --project work/my-mv --workers 2 --out work/my-mv/master.mp4

# Run Camera + Sync + Real DOM Layout (16:9 & 9:16) + Frame-Diff Rhythm gates
node skills/versecut/core/cli.mjs lint --project work/my-mv --video work/my-mv/master.mp4 --out work/my-mv/gates.json

# Generate <=7MB audible 720p proxy + contact sheets + 1:1 native evidence stills
node skills/versecut/core/cli.mjs review --video work/my-mv/master.mp4 --every 3 --out-dir work/my-mv/review
```

---

## 4. Exporting to Remotion Studio (Optional)

```bash
node skills/versecut/core/cli.mjs render \
  --project work/my-mv \
  --engine remotion \
  --export-only \
  --out-dir work/my-mv-remotion
```

---

## 5. Exporting a Universal NLE Edit Kit (`--format edit-kit`)

Need to continue editing in **Premiere Pro**, **DaVinci Resolve**, **Final Cut Pro**, or **Jianying / CapCut**? Export a portable, checksummed handoff folder with a clean subtitle-free video plate, lossless dry vocal WAV, optional isolated foley stem, synchronized SRT, and shot sheet:

```bash
node skills/versecut/core/cli.mjs export \
  --project work/my-mv \
  --format edit-kit \
  --out-dir work/my-mv-edit-kit \
  --json
```

See [docs/nle-handoff.md](docs/nle-handoff.md) for track import steps and portability guarantees.

---

## 6. Optional Thin Local MCP Adapter

To expose Versecut's safe verification and export commands over standard **stdio JSON-RPC 2.0 MCP** (zero extra npm dependencies, workspace-confined paths):

```bash
node adapters/mcp/server.mjs --workspace /path/to/your/workspace
```

See [adapters/mcp/README.md](adapters/mcp/README.md) for host configuration snippets and tool boundaries.

Inside `work/my-mv-remotion/`, install the optional React/Remotion packages and run `npm run studio` or `npm run render`.
