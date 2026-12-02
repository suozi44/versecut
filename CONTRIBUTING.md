# Contributing to Versecut (词镜)

Thank you for helping improve Versecut! Please review the architectural invariants in [ROADMAP.md](ROADMAP.md) and [MAINTENANCE.md](MAINTENANCE.md) before opening a pull request.

## Ground Rules

1. **Preserve core zero-dependency ESM:** Code under `skills/versecut/` must run on Node.js `>= 18` with zero npm runtime dependencies and zero Python requirement.
2. **Keep rendering 100% deterministic:** Never use `Math.random()`, `Date.now()`, or wall-clock timers inside `skills/versecut/runtime/` or `skills/versecut/styles/`. Use the seeded helpers in `skills/versecut/runtime/motion.mjs`.
3. **Never commit generated media or local paths:** Keep temporary outputs inside `work/` (gitignored). Do not commit rendered `.mp4`/`.gif` files, build caches, or absolute machine paths.
4. **Ship tests with behavior changes:** Every bug fix or schema/CLI change should include a focused test under `tests/v3/`.

## Local Verification Before Opening a PR

```bash
# 1. Check local tools (Node, FFmpeg/FFprobe, Chromium/Edge, CJK fonts)
node skills/versecut/core/cli.mjs doctor

# 2. Run the full real-browser & FFmpeg test suite
npm test

# 3. Run release hygiene & documentation drift audit
npm run audit:release
```

## Areas Where Contributions Help Most

- **New acting & camera recipe cards** under `skills/versecut/references/` (verified against existing schema fields).
- **Cross-platform edge cases** (font fallback, Windows/macOS/Linux Chromium/FFmpeg quirks, CJK/RTL lyric wrapping).
- **Original copyright-free starter showcases** (diverse tempos and languages, with explicit license provenance).
- **Offline Skill trigger & routing evals** covering realistic bilingual user requests and negative boundaries.
