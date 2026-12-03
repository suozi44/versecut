# Versecut (词镜) · Development, Architecture & Roadmap

Engineering architecture, invariants, local verification, style extension guide, and product roadmap for **Versecut v3.0.1**.

---

## 1. Repository Layout

```text
.
├── .claude-plugin/ · .codex-plugin/ · .cursor-plugin/  # Host plugin manifests
├── .github/                                            # Workflows, CONTRIBUTING, SECURITY
├── adapters/mcp/                                       # Optional zero-dependency local stdio MCP adapter
├── docs/                                               # Docs hub, NLE handoff, architecture & roadmap, visual assets
├── evals/                                              # Offline skill routing & alignment contract benchmarks
├── examples/midnight-express-en/                       # Heterogeneous 128 BPM English starter example
├── scripts/                                            # Showcase site builder & npm pack verifier
├── site/showcase/                                      # Live dark-cinema bilingual showcase website source
├── skills/versecut/                                    # Self-contained installable Agent Skill & CLI (MIT)
│   ├── SKILL.md                                        # Director workflow (Guided / Autopilot / Revision)
│   ├── core/                                           # Pure Node ESM backend (16 CLI commands, zero deps)
│   ├── runtime/                                        # 6-layer deterministic browser optical stage & review UI
│   ├── styles/                                         # 11 handcrafted native generative art renderers
│   ├── references/                                     # Director playbooks & cross-style acting recipes
│   └── showcase/rainy-window-song/                     # Original copyright-free Chinese vocal showcase
├── tests/v3/                                           # Real-Chromium & real-FFmpeg regression suite
├── gemini-extension.json · llms.txt · package.json     # Multi-host & npm entrypoints
└── README.md · README.zh-CN.md · CHANGELOG.md · LICENSE
```

> The archived v2.0 codebase (`9c2a544`) is preserved permanently on tag `v2.0-legacy`.

---

## 2. Core Engineering & Aesthetic Invariants

1. **Pure Node ESM & Determinism:** Node.js `>= 18`, zero core `npm install` dependencies, zero Python. Never use `with { type: "json" }` (breaks Node 18) or `Math.random()` inside renderers; every frame `render(t)` must be bit-deterministic from time `t`.
2. **Evidence-First Sync & Audio Hygiene:** Observed acoustic onsets remain strictly separated from theoretical BPM grids; never fabricate word-level timestamps from line-level LRC; dry vocals never pass through foley EQ filters; sample measurements are always reported separately from general automated thresholds (`≤ 1 frame` lag, `≤ 1 LU` loudness delta).
3. **Real DOM Optical Discipline:** `#fx-layer` always sits below `#subtitle-layer`; subtitles never inherit camera shake; effective lyric height stays `>= 5%` of frame height (`54px` on 1080p landscape, `96px` on 1920px portrait); CJK wrapping avoids orphan single-character lines and kinsoku violations.
4. **Offline & Hygiene Discipline:** Core execution makes zero outbound network requests and never uploads user audio. Never commit absolute local paths, generated videos/GIFs, build caches, or unlicensed media. All public JSON outputs pass `assertPublic()`.

---

## 3. Running Verification Locally

```bash
# Full real-Chromium + real-FFmpeg regression suite (Node 18 / 20 / 24)
npm test

# Skill routing evals & offline alignment benchmark
npm run eval:skill
npm run eval:alignment

# Release hygiene & npm tarball install check
npm run audit:release
npm run verify:npm-install

# Optional real Remotion v4 integration test (in an external temp host directory)
node tests/v3/optional-remotion.mjs /tmp/remotion-host
```

---

## 4. Adding a New Native Art Style

1. Create `skills/versecut/styles/<style-id>/{tokens.json,STYLE.md,renderer.mjs}`.
2. Build genuinely distinct medium craft (composition, procedural surface, original protagonist silhouette, diegetic lyric carrier).
3. Register the style in `skills/versecut/styles/index.mjs`.
4. Verify zero collisions and `>= 5%` text height on both `16:9` and `9:16` via `gallery` and `lint`, then run `npm test`.

---

## 5. Roadmap

### Shipped (`v3.0.0` – `v3.0.1`)

- **M1 · Live Showcase & Verifiable Pipeline:** Reproducible `build:showcase-site`, artifact-aware `audit:release`, `verify:npm-pack`, and automated GitHub Pages deployment.
- **M2 · Interactive Review & Mode Routing:** Frame-anchored `versecut preview` + hash-bound `review-plan.v1.json`, `Guided / Autopilot / Revision` modes in `SKILL.md`, and offline skill routing evals (`npm run eval:skill`).
- **M3 · Alignment Contract, Recipes & English Example:** Line-level graceful degradation, `versecut align` candidate-then-confirm workflow + offline benchmark (`npm run eval:alignment`), 3 directing recipes, and `examples/midnight-express-en/`.
- **M4 · npm Distribution, NLE Edit-Kit & Thin MCP Adapter:** Published zero-dependency npm package (`1.31 MB` after `v3.0.1` WAV→OGG compression), `versecut export --format edit-kit`, local stdio MCP adapter (`adapters/mcp/`), and multi-host manifests.
- **Dark-Cinema Showcase & Visual Craft Polish (`v3.0.1`):** Redesigned dark-cinema showcase site with 27s natural-ending cut (6 physical transition chapters), Side A/B contrast player, A24-style 11-style index, clean mid-lyric gallery stills, CJK kinsoku line-breaking, subtle vignette & 15 Hz film grain, and streamlined repository docs.

### Upcoming Focus

- **First-Class Japanese Song Support (J-POP / Anime / City Pop):** Shift-JIS/EUC-JP & bilingual JP+ZH LRC merging, `lang="ja"` typography & kana kinsoku wrapping, dual-line subtitle safe-zone linting, optional `<ruby>` furigana display, and JP directing recipes.
- **Human-Audited Alignment Corpus:** Independent human-verified song timing sign-off complementing the synthetic offline alignment benchmark.
- **Live Multi-Host Verification:** End-to-end GUI import validation on Cursor and Gemini CLI alongside Claude Code and Codex.
- **Community Showcases:** Additional copyright-clear showcases across tempos, genres, and languages via GitHub Discussions.
