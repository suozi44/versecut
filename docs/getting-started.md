# Versecut (词镜) · Getting Started

Turn any song with vocals and lyrics into a deterministic, 1080p code-compiled music video in minutes — with **zero Python** and **zero core `npm install`**.

---

## 1. Prerequisites

| Dependency | Requirement | Notes |
| :--- | :--- | :--- |
| **Node.js** | `>= 18.0.0` (core runtime & CLI) | Tested on Node 18 / 20 / 24. Upstream `npx skills` CLI requires `>= 22.20.0`. |
| **FFmpeg & FFprobe** | On `PATH` (or `FFMPEG_PATH` / `FFPROBE_PATH`) | Audio analysis, lossless dry-vocal muxing, H.264 BT.709 encode, and review proxies. |
| **Chrome / Edge / Chromium** | System browser (or `CHROME_PATH`) | Driven via native loopback WebSocket CDP — no Playwright/Puppeteer download required. |
| **CJK Fonts** | System serif/sans CJK fonts | On Linux CI, install `fonts-noto-cjk`; Windows/macOS work out of the box. |

Check everything in one command:

```bash
npx versecut doctor
```

---

## 2. Installation

### Option A — Install as an Agent Skill (`skills.sh`)

```bash
npx skills add suozi44/versecut
```

Works with Claude Code, Codex, Cursor, Gemini CLI, and any `SKILL.md`-compatible agent.

### Option B — Run or Install CLI via npm

```bash
npx versecut --help
# or install globally
npm install -g versecut
```

### Option C — Ask Your Agent via `llms.txt`

```text
Install Versecut for me by reading https://raw.githubusercontent.com/suozi44/versecut/main/llms.txt
```

### Option D — Manual Offline Install (Node `>= 18.0.0`)

Copy the self-contained `skills/versecut/` folder directly into `~/.claude/skills/versecut` or `~/.codex/skills/versecut`.

---

## 3. Creating Your First Lyric MV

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

Listen to `beat-check.wav` to verify observed hits align with the music (`--grid` is opt-in theoretical reference only).

### Step 3: Audition Styles & Interactive Frame Review

```bash
versecut validate --project work/my-mv
versecut gallery  --project work/my-mv --out-dir work/my-mv/gallery
versecut preview  --project work/my-mv
```

In `versecut preview`, pause on any frame, pin shot/lyric/transition notes, export `review-plan.v1.json`, and verify it with `versecut review-plan --project work/my-mv --input work/my-mv/review-plan.v1.json`.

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

---

## 4. Further Reading

- [Universal NLE Handoff Guide](nle-handoff.md)
- [Optional Local stdio MCP Adapter](../adapters/mcp/README.md)
- [Development & Architecture Guide](development.md)
- [Core CLI Reference](../skills/versecut/core/README.md)
