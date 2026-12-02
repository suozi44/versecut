# Changelog

All notable changes to **Versecut (词镜)** are documented in this file.

## [Unreleased]

### Added
- Public engineering roadmap ([docs/roadmap.md](https://github.com/suozi44/versecut/blob/main/docs/roadmap.md)) covering Milestones M1–M4.
- Agent-friendly installation guide ([llms.txt](https://github.com/suozi44/versecut/blob/main/llms.txt)) and repository governance docs ([.github/SECURITY.md](https://github.com/suozi44/versecut/blob/main/.github/SECURITY.md), [.github/CONTRIBUTING.md](https://github.com/suozi44/versecut/blob/main/.github/CONTRIBUTING.md)).
- M1 live showcase site contract (`site/showcase/selection.v1.json`), bilingual web showcase (`site/showcase/`), reproducible showcase builder, artifact-aware release auditing, npm pack preflight, and GitHub Pages workflow.
- M2 trusted interactive review workbench (`skills/versecut/runtime/review-ui.mjs`, `versecut preview`, `versecut review-plan`, and `review-plan.v1.json` schema/freshness verification) with frame-anchored shot/lyric/transition/audio/global notes, synthetic-view warnings, read-only stale-plan inspection, and zero-overhead `render=1` isolation.
- M2 `SKILL.md` bilingual trigger refinement and three execution modes (`Guided`, `Autopilot`, `Revision`) backed by an offline CI-testable `evals/` suite (`npm run eval:skill`).
- M3 line-level lyric graceful degradation in `SKILL.md`, external alignment contract (`core/audio/alignment/`, `versecut align`, explicit `--confirm` application, optional local adapter contract, and `evals/alignment/` fixed synthetic offline contract benchmark with P90 ≤ 120 ms on matched words; independent human-audited corpus still pending maintainer sign-off).
- M3 cross-style directing recipes (`skills/versecut/references/recipes/`) mapped directly to existing `storyboard.v3.json` fields with zero new DSL, plus a second heterogeneous fast-paced English starter showcase (`examples/midnight-express-en/`, kept outside the npm tarball).
- M4 npm distribution hardening (`scripts/verify-npm-pack.mjs --install-check` with real tarball install across spaces/CJK paths and `≤ 9 MB` budget, plus maintainer-gated OIDC `.github/workflows/publish-npm.yml`).
- M4 universal NLE handoff kit (`versecut export --format edit-kit` + explicit `--no-subtitles` clean video plate switch separate from `--picture-only`, lossless dry-vocal WAV, optional isolated foley stem, synchronized SRT, shot sheet, portable SHA-256 manifest, and [docs/nle-handoff.md](docs/nle-handoff.md)).
- M4 zero-dependency thin local stdio MCP adapter (`adapters/mcp/`) derived from the single CLI command descriptor with workspace path confinement, plus static multi-host manifests (`.cursor-plugin/plugin.json`, `gemini-extension.json`).

### Fixed
- Prevented `preview.html` from silently falling back to the demo storyboard when explicit `?storyboard=`, `?beats=`, `?lyrics=`, or `?reviewContext=` resources fail to load, and surfaced audio load/playback errors instead of swallowing them.

## [3.0.0] - 2026-12-02

### Added
- **Pure Node.js 18+ ESM single stack:** Zero Python and zero core `npm install` dependencies across the full `versecut` CLI (`doctor`, `init`, `lyrics`, `analyze`, `beat-click`, `validate`, `stills`, `render`, `mix`, `lint`, `review`, `gallery`).
- **6-layer cinema optical stage & 11 handcrafted native art styles:** `editorial-paper`, `pixel-cinema`, `collage-stopmotion`, `ink-vermilion`, `shadow-puppet`, `papercraft-diorama`, `risograph-zine`, `starlight-noir`, `ukiyoe-woodblock`, `rubber-hose-film`, and `one-line-kinetic`, each with bespoke character animation and diegetic subtitle carriers.
- **14 deterministic cross-style physical media transitions:** Hand-crafted canvas compositors (`pixel-mosaic`, `paper-tear`, `ink-sweep`, `shadow-curtain`, `popup-fold`, `riso-roller`, `watercolor-bloom`, `iris-wipe`, `baren-wipe`, `light-leak`, `snow-gust`, `dissolve`, `mist`, `cut`) with strict C0 continuity and bit-exact determinism tests.
- **Observed acoustic beat & dry-vocal audio hygiene:** 10ms spectral onset/dropout extraction bound to audio SHA-256 and offsets; opt-in 12-semitone harmonic organic foley ducking 300–3500 Hz; measured AAC offset compensation and loudness alignment.
- **4 automated QA gates & Three-Eye Review:** `camera-lint`, `sync-lint`, real Chromium DOM `layout-lint` (`16:9` & `9:16` Douyin/Reels safe-zone), native-rate `rhythm-lint`, plus `≤7 MB` audible 720p review proxy and `1:1` evidence stills.
- **Original bundled showcase:** 46-second copyright-free Chinese vocal showcase (`skills/versecut/showcase/rainy-window-song/`) with both `16:9` and `9:16` multi-style storyboards.
- **Optional editable Remotion export:** `--engine remotion --export-only` sharing the exact same 6-layer stage.

### Fixed
- Stabilized headless Chromium 161 startup `Page.navigate` race (`net::ERR_ABORTED`), Windows Node 18 worker mixed-case `PATH` tool lookup, and native 1:1 viewport capture determinism in `verifyFrames` mode across Windows, macOS, and Linux CI.
