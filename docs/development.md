# Versecut (词镜) · Development & Architecture Guide

This guide documents repository layout, engineering invariants, testing guarantees, and how to extend **Versecut v3.0**.

---

## 1. Repository Layout

```text
.
├── .claude-plugin/ · .codex-plugin/ · .cursor-plugin/  # Host plugin manifests
├── .github/                                            # CI/Pages/npm workflows, CONTRIBUTING, SECURITY
├── adapters/mcp/                                       # Optional zero-dependency local stdio MCP adapter
├── docs/                                               # Guides, roadmap, NLE handoff & visual assets
├── evals/                                              # Offline skill routing & alignment contract benchmarks
├── examples/midnight-express-en/                       # Heterogeneous 128 BPM English starter example
├── scripts/                                            # Showcase site builder & npm pack verifier
├── site/showcase/                                      # Live bilingual showcase website source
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

> The archived v2.0 codebase (`9c2a544`) is preserved on branch `archive/v2-legacy-9c2a544`.

---

## 2. Engineering & Aesthetic Invariants

1. **Zero Core npm / Zero Python:** Never introduce `with { type: "json" }` (breaks Node 18), `Math.random()` inside renderers, or Python dependencies. Every frame `render(t)` must be 100% deterministic from time `t`.
2. **Vocal-First Truthfulness:** Never fabricate word-level timestamps from line-level LRC, never fill observed beat arrays from theoretical BPM grids, and never run dry vocals through foley EQ filters.
3. **Real DOM Optical Discipline:** `#fx-layer` always sits below `#subtitle-layer`; subtitles never inherit camera shake; effective lyric height stays `>= 5%` of frame height (`54px` on 1080p landscape, `96px` on 1920px portrait); CJK wrapping avoids orphan single-character lines and kinsoku violations.
4. **Hygiene & Budgets:** Never commit absolute local user paths, rendered videos/GIFs, or unlicensed media. All public JSON outputs pass `assertPublic()`.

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

## 4. Adding a New Native Style

1. Create `skills/versecut/styles/<style-id>/{tokens.json,STYLE.md,renderer.mjs}`.
2. Build genuinely distinct medium craft (composition, procedural surface, original protagonist silhouette, diegetic lyric carrier).
3. Register the style in `skills/versecut/styles/index.mjs`.
4. Verify zero collisions and `>= 5%` text height on both `16:9` and `9:16` via `gallery` and `lint`, then run `npm test`.
