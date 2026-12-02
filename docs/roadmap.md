# Versecut (词镜) · Public Product & Engineering Roadmap

> **Core positioning:** Versecut focuses on **end-to-end verifiable lyric cinema** — from vocals, verified lyrics, and expressive per-shot acting, to deterministic frames, audited layout safety, interactive review, and portable NLE delivery.

---

## Core Engineering Invariants

1. **Pure Node ESM runtime:** Node.js `>= 18`, zero core `npm install` dependencies, zero Python. Local `ffmpeg`, `ffprobe`, and Chromium/Edge are explicitly verified by `versecut doctor`.
2. **Evidence-first sync & audio hygiene:** Observed acoustic onsets remain strictly separated from theoretical BPM grids; dry vocals stay independent; real Chromium DOM layout gates (`16:9` & `9:16`) and native-rate rhythm gates remain mandatory.
3. **Honest metric reporting:** Sample measurements (e.g., `0 ms` AAC lag on the bundled showcase) are always reported separately from general automated gate thresholds (`≤ 1 frame` lag, `≤ 1 LU` loudness delta).
4. **Repository & tarball hygiene:** No generated videos, GIFs, or caches committed to Git or npm tarballs. Every interchange schema (`selection`, `demo-manifest`, `review-plan`, `alignment`) is explicitly versioned.
5. **Offline & local-first:** Core execution makes zero outbound network requests, never uploads user audio, and never silently downloads models.

---

## Shipped Milestones (`v3.0.0`)

- **M1 · Live Audible Showcase & Verifiable Release Pipeline:** Bilingual showcase site (`site/showcase/`), reproducible `build:showcase-site`, artifact-aware `audit:release`, `verify:npm-pack`, and GitHub Pages deployment workflow.
- **M2 · Trusted Interactive Review Workbench & Mode Routing:** `versecut preview`, `versecut review-plan` (`review-plan.v1.json` bound to storyboard & audio SHA-256), `Guided / Autopilot / Revision` modes in `SKILL.md`, and offline skill routing evals (`npm run eval:skill`).
- **M3 · Alignment Contract, Directing Recipes & Heterogeneous Showcase:** Line-level graceful degradation, `versecut align` candidate-then-confirm word-alignment contract + offline benchmark (`npm run eval:alignment`), 3 cross-style directing recipes (`skills/versecut/references/recipes/`), and a second fast-tempo English example (`examples/midnight-express-en/`).
- **M4 · npm Distribution, NLE Handoff & Thin MCP Adapter:** Published `versecut` on npm with real tarball install verification across spaces/CJK paths, `versecut export --format edit-kit` (clean `--no-subtitles` H.264 BT.709 plate + lossless dry vocal WAV + isolated foley + SRT + portable SHA-256 manifest), zero-dependency local stdio MCP adapter (`adapters/mcp/`), and multi-host manifests for Claude Code, Codex, Cursor, and Gemini CLI.

---

## Upcoming Focus

- **Cinema Showcase & Visual Craft Polish:** Dark cinema theater showcase site with A24-style interactive style index, full natural-ending showcase cut, clean mid-lyric per-style gallery frames, and upgraded camera & CJK line-breaking craft.
- **Human-Audited Alignment Corpus:** Independent human-verified song timing sign-off complementing the synthetic offline alignment contract benchmark.
- **Live Multi-Host Verification:** End-to-end host import validation on Cursor and Gemini CLI GUIs alongside Claude Code and Codex.
- **Community Showcases:** Additional original copyright-free songs across diverse tempos, genres, and languages contributed via GitHub Discussions.
