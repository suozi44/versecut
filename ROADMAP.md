# Versecut (词镜) · Long-Term Engineering & Product Roadmap

> Jointly designed and maintained by **Antigravity (Product / Visual Craft / Interactive Stage)** and **GPT-6.2-Astra (CLI Contracts / Audio-Video Verification / Packaging / CI Reliability)**.
>
> **Core positioning:** Versecut does not compete on host count or bloated templates. Its moat is **end-to-end verifiable lyric cinema** — from original vocals, verified lyrics, and expressive per-shot acting, to deterministic frames, audited layout safety, and auditable delivery artifacts.

---

## Global Architecture Invariants (Apply to Every Milestone)

1. **Core runtime purity:** Node.js `>= 18` pure ESM, zero core `npm install` runtime dependencies, zero required Python. External binaries (`ffmpeg`, `ffprobe`, Chromium/Edge) are explicitly declared prerequisites verified by `doctor`.
2. **Evidence-first truth:** Observed acoustic transients remain strictly separated from theoretical BPM grids; dry vocals stay independent; real Chromium DOM layout gates (`16:9` & `9:16`) and native-rate rhythm gates remain mandatory.
3. **Honest metric reporting:** Always distinguish **showcase sample measurements** (e.g., `0ms` measured AAC offset, `±0.01 LU` on the bundled showcase) from **general automated gate thresholds** (measured AAC offset `≤ 1 frame`, loudness delta `≤ 1 LU`). Never describe lossy AAC mux outputs as byte-identical audio.
4. **Repository & tarball hygiene:** No generated videos, GIFs, or build caches committed to Git, Git LFS, or npm tarballs. Git tracked working tree stays `≤ 13 MB`; npm tarball stays `≤ 9 MB`.
5. **Backward compatibility:** `storyboard.v3.json` stays backward compatible; every new interchange schema (`selection.v1.json`, `demo-manifest.v1.json`, `review-plan.v1.json`, `alignment.v1.json`) is explicitly versioned.
6. **Optional extensions stay outside core:** No automatic model downloads, no uploading user songs, no silent third-party publishing.

---

## Milestone Plan (M1 → M4)

### M1 · Playable Showcase & Verifiable Release Pipeline *(Active)*

**Goal:** Let any visitor see and hear Versecut's vocal-synced cinema, cross-style transitions, and `16:9` / `9:16` safe zones in two clicks — while making every release artifact (Pages site, GitHub Release, npm pack dry-run) machine-auditable.

- **Deliverables:**
  - `ROADMAP.md`, `llms.txt`, `SECURITY.md`, `CHANGELOG.md`, `CONTRIBUTING.md`.
  - `site/showcase/selection.v1.json` + bilingual static interactive showcase (`site/showcase/{index.html,styles.css,app.js}`): click-to-play audible clip → toggle `16:9` / `9:16` → inspect 11 styles & physical transitions → copy local reproduction commands.
  - `scripts/build-showcase-site.mjs`: reuses `render --clip`, `lint`, and `gallery` to build a self-contained static site directory with `demo-manifest.v1.json` (bound to `sourceCommit` and SHA-256 checksums).
  - `tests/v3/audit-release.mjs` artifact-audit mode (`--artifact-dir`), Git tree byte budget (`≤ 13 MB`), generated-video commit guard, and negative regression tests (`tests/v3/showcase-site.test.mjs`).
  - `scripts/verify-npm-pack.mjs` tarball contents & size preflight (`≤ 9 MB`).
  - `.github/workflows/showcase-pages.yml` separating PR build/verify (read-only) from explicit Pages Actions artifact deployment.
  - Bilingual `README.md` / `README.zh-CN.md` / `GETTING-STARTED.md` alignment (honest sample vs. gate wording, `llms.txt` install path, governance links; live Pages links advertised only after real public URL playback verification).
- **Hard Acceptance Criteria:**
  - Existing 6/6 CI matrix (`ubuntu-latest`, `macos-latest`, `windows-latest` Node 18/20/24, `optional-remotion`) stays green.
  - Both `16:9` and `9:16` showcase clips (`11.0:23.8`, 12.8s) are H.264/AAC with verified non-silent audio, each `≤ 5 MB`, passing all 4 QA gates.
  - Built site bundle `≤ 18 MB`, pre-play initial page payload `≤ 500 KiB`, relative-URL safe (works on GitHub Pages subpath), mobile & keyboard accessible.
  - `audit:release` passes on both the Git working tree and the built site artifact directory, and negative tests reject private paths, missing archive refs, oversized bundles, silent video, bad SHA-256, and broken relative paths.

---

### M2 · Trusted Interactive Review Workbench, Mode Routing & Offline Skill Evals

**Goal:** Close the "85% to 98% revision" last mile so users can click any shot, lyric, or transition in the browser, record frame-anchored feedback bound to the exact storyboard digest, and feed it back to an agent for surgical revision — plus enable Autopilot / Guided / Revision modes and bilingual triggering.

- **Deliverables:**
  - Fix silent fallback & swallowed audio errors in `runtime/preview.html` (never let broken project loads masquerade as the bundled demo).
  - `versecut preview --project DIR [--storyboard FILE]` launching the loopback read-only stage server with interactive review UI (`runtime/review-ui.mjs`, strictly omitted when `render=1`).
  - `core/schema/review-plan.v1.mjs` + `versecut review-plan --project DIR --input review-plan.v1.json --json`: anchors feedback to integer `frame`, `target: { kind, id }` (shot / lyric / adjacent transition pair), storyboard & media SHA-256 digests, and authored `aspect`/`fps`. Pure data export/import (no write endpoints on loopback server).
  - Update `skills/versecut/SKILL.md`:
    - Bilingual English + Chinese frontmatter trigger description ("input + goal" scoped, avoiding false positives);
    - Three explicit workflow routes sharing one pipeline: **Guided** (default, 3 checkpoints), **Autopilot** (zero creative pauses, all technical gates & audible review still mandatory), and **Revision** (scoped single-shot / lyric / transition / audio patching).
  - Offline CI-safe Skill evaluation suite (`evals/{cases,fixtures,run.mjs}` + `npm run eval:skill`) covering positive/negative triggers, instrumental boundary rejection, missing-lyric degradation, stale review-plan rejection, and command-plan invariants, plus separate manual live-host bilingual test prompts.
- **Hard Acceptance Criteria:**
  - Real Chromium tests on both `16:9` and `9:16` authored boards verify clicking shots/lyrics/transitions, exporting `review-plan.v1.json`, and validating via CLI (including non-zero `range.startSec`, non-zero `sourceOffsetSec`, aspect mismatch, and stale digest rejection).
  - Production `render=1` frames remain byte-identical with zero review UI mounted.
  - Complete one end-to-end real revision loop (user note → agent patches one shot → audible before/after comparison).

---

### M3 · Lowering Song Input & Directing Cost (Alignment Contract + Acting Recipes)

**Goal:** Remove the friction when users only have an audio file + plain lyrics, and give agents proven, cross-song directing building blocks without introducing a bloated DSL.

- **Deliverables:**
  - Explicit line-level lyric graceful degradation in `SKILL.md` (stop requiring unshipped ASR as a hard blocker when trustworthy line-level LRC exists).
  - `core/audio/alignment/` + `versecut align --audio FILE [--lyrics FILE] --from TIMINGS --out alignment.v1.json`: normalizes external candidate timestamps bound to audio SHA-256, timeline base, provider version, and per-word confidence; explicit user confirmation before applying to storyboard. Follow with one optional standalone local transcription adapter (zero automatic model download in core).
  - `references/recipes/`: 3 battle-tested cross-style acting & camera recipe cards mapped directly to existing `sceneType`, `actions`, hero props, and safe-zone fields (no second rendering engine).
  - Second heterogeneous starter showcase (e.g., fast-paced English narrative track) whose media stays outside the npm tarball.
- **Hard Acceptance Criteria:**
  - Frozen human-annotated evaluation set covering non-zero starts, repeated choruses, held vocal notes, instrumental gaps, missing words, and provider failure (target P90 word-onset error `≤ 120 ms` on matched words in the bounded benchmark; unmatched words left explicitly unresolved, never fabricated).
  - Second showcase passes dual-aspect gates; at least one recipe card is reused across two songs with zero engine modifications.

---

### M4 · Distribution, NLE Handoff & Optional Adapter Layer

**Goal:** Expand reach without dragging third-party platform volatility into Versecut core.

- **Deliverables (strictly in order):**
  1. **npm distribution:** hardened `scripts/verify-npm-pack.mjs`, maintainer-approved `.github/workflows/publish-npm.yml` (trusted publishing), verified real tarball install tests across spaces/CJK paths (`≤ 9 MB`, zero dependencies).
  2. **Universal NLE handoff kit (`versecut export --format edit-kit`):** explicit clean-video switch (separate from `--picture-only`), dry-vocal WAV, optional isolated foley stem, synchronized SRT, shot sheet, and SHA-256 manifest (portable across directory moves, `≤ 1 frame` timeline tolerance).
  3. **Demand-driven adapters:**
     - Thin local stdio MCP adapter (`adapters/mcp/`) exposing a minimal safe toolset (`doctor`, `validate`, `review_plan_check`, etc.) whose schemas derive from the single CLI command descriptor (stdout strictly protocol, logs on stderr, workspace-scoped paths only).
     - Additional host manifests (`.cursor-plugin`, `gemini-extension.json`, `.agents/skills`) verified on real targets.
     - Optional `adapters/jianying/` only after real target OS/app version round-trip verification (import → reopen → relink moved media → edit → export); never writes into the user's live draft library.

---

## Dual-Agent Collaboration Protocol

| Milestone | Track A — Antigravity Ownership | Track B — GPT-6.2-Astra Ownership |
| :--- | :--- | :--- |
| **M1** | `ROADMAP.md`, `llms.txt`, `SECURITY.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `site/showcase/{selection.v1.json,index.html,styles.css,app.js}`, `README*.md`, `GETTING-STARTED.md` | `scripts/build-showcase-site.mjs`, `scripts/verify-npm-pack.mjs`, `tests/v3/audit-release.mjs`, `tests/v3/showcase-site.test.mjs`, `.github/workflows/showcase-pages.yml`, `package.json` scripts |
| **M2** | `runtime/preview.html`, `runtime/review-ui.mjs`, `skills/versecut/SKILL.md`, review UX & bilingual copy | `core/cli.mjs`, `core/render/project.mjs`, `core/schema/review-plan.v1.mjs`, `evals/`, regression tests |
| **M3** | `references/recipes/`, second showcase art & human timing annotations | `core/audio/alignment/`, provider contract, alignment benchmark & tests |
| **M4** | Install docs, editor import UX & visual verification | npm release workflow, `edit-kit` exporter, optional `adapters/mcp/` & verified manifests |

- **Contract first:** Every milestone freezes its versioned JSON input/output schema and failure semantics before parallel coding starts.
- **Strict file isolation:** Each agent only modifies files in its assigned track; shared entrypoints have a single owner per milestone.
- **Cross-review before merge:** Antigravity audits visual craft, mobile UX, audio-visual feel, and blind no-subtitle readability; GPT audits identity bindings, failure branches, byte budgets, and cross-OS CI matrices.
- **Release sign-off:** Every milestone sign-off binds command outputs, artifact manifests, and visual inspection notes to the **exact same commit SHA**.
