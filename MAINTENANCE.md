# Versecut (词镜) · Maintenance & Contributor Guide

This guide documents repository layout, testing guarantees, aesthetic contracts, and release checks for **Versecut v3.0**.

---

## 1. Repository Architecture

```text
.
├── .claude-plugin/plugin.json         # Claude Code plugin metadata
├── .codex-plugin/plugin.json          # Codex plugin metadata
├── .github/workflows/ci.yml           # Linux (Node 18) · macOS (Node 20) · Windows (Node 18 / 20 / 24) + Remotion CI
├── docs/assets/                       # Brand SVG logo, architecture diagram, gallery & showcase posters
├── skills/versecut/                   # Self-contained installable Agent Skill (MIT LICENSE included)
│   ├── SKILL.md                       # Director workflow entry (vocal-first, 3 human checkpoints)
│   ├── LICENSE                        # Standalone MIT license copy
│   ├── agents/openai.yaml             # Agent UI metadata & default prompt
│   ├── core/                          # Pure Node ESM backend (zero npm, zero Python)
│   │   ├── cli.mjs                    # 12 unified subcommands (`versecut` / `mv-cli`)
│   │   ├── audio/                     # LRC/SRT/VTT lossless parser, FFT/beats, harmonic foley, AAC offset
│   │   ├── gates/                     # Camera, Sync, Real DOM Layout, Rhythm, Review proxy prep
│   │   ├── render/                    # Native WebSocket CDP, multi-worker chunks, gallery, Remotion export
│   │   ├── schema/                    # Strict storyboard + SHA-256 + interval validation
│   │   └── utils/                     # Environment doctor, project init, path confinement, media probe
│   ├── runtime/                       # 6-layer deterministic browser stage (`window.__MV_API__`)
│   │   ├── stage-shell.mjs            # L1 BG -> L2 World -> L3 Fore -> L4 Transition -> L5 FX -> L6 Subtitles
│   │   ├── motion.mjs                 # C1 world camera, Disney arcs, beat kicks, 16:9 & 9:16 safe zones
│   │   ├── lyrics-layer.mjs           # Word-timed lyrics enforcing >=5% height floor (54px / 96px)
│   │   ├── preview.html               # Interactive Versecut Studio preview workbench
│   │   └── remotion-bridge.jsx        # Shared 1080p/portrait Remotion composition
│   ├── styles/                        # 11 native generative art engines + shared craft algorithms
│   ├── references/                    # 6 concise director playbooks
│   └── showcase/rainy-window-song/    # 100% original copyright-free Chinese vocal showcase (16:9 & 9:16)
└── tests/v3/                          # Real-browser & real-FFmpeg regression suite
```

> The archived v2.0 software-pixel codebase (`9c2a544`) is preserved intact on git branch `archive/v2-legacy-9c2a544` for historical reference.

---

## 2. Engineering & Aesthetic Invariants

1. **Zero Core npm / Zero Python**: Never introduce `with { type: "json" }` (breaks Node 18), `Math.random()` inside renderers, or Python dependencies. Every frame `render(t)` must be 100% deterministic from time `t`.
2. **Vocal-First Truthfulness**: Never fabricate word-level timestamps from line-level LRC, never fill observed beat arrays from theoretical BPM grids, and never run dry vocals through foley EQ filters.
3. **Real DOM Optical Discipline**: `#fx-layer` must always sit below `#subtitle-layer`; subtitles never inherit camera shake; effective lyric height must stay `>= 5%` of frame height (`54px` on 1080p landscape, `96px` on 1920px portrait).
4. **No Private Paths or Copyrighted Media**: Never commit absolute local user paths or unlicensed commercial songs/lyrics. All public JSON outputs pass `assertPublic()`.

---

## 3. Running Tests Locally

```bash
# Full real-Chromium + real-FFmpeg regression suite (Node 18 / 20 / 24)
npm test

# Optional real Remotion v4 integration test (in an external temp host directory)
node tests/v3/optional-remotion.mjs /tmp/remotion-host
```

---

## 4. Adding a New Native Style

1. Create `skills/versecut/styles/<style-id>/{tokens.json,STYLE.md,renderer.mjs}`.
2. Build genuinely distinct medium craft (composition, procedural surface, protagonist form, lyric carrier) — never clone an existing silhouette with recolored tokens.
3. Register the style in `skills/versecut/styles/index.mjs`.
4. Verify zero collisions and `>= 5%` text height on both `16:9` and `9:16` via `gallery` and `lint`, and run `npm test`.
