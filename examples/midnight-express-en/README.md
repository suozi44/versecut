# Midnight Express · Heterogeneous English Starter Showcase (128 BPM)

Second Versecut starter project, intentionally contrasting with the bundled slow Chinese ballad (`skills/versecut/showcase/rainy-window-song/`):

- **Language & pacing:** Fast 128 BPM English narrative (`16.0 s`, 4 shots across `risograph-zine` → `collage-stopmotion` → `one-line-kinetic` → `starlight-noir`) with an observed pre-chorus drop hit at `7.50 s`.
- **Outside the npm tarball:** Lives under `examples/` so its media (`audio/midnight-express.ogg`, ~90 KB, zero-padding Ogg Vorbis) never inflates the published npm package.
- **Line-level graceful degradation:** Both `storyboard.v3.json` (`16:9`) and `storyboard.portrait.v3.json` (`9:16`) run directly from trustworthy line-level LRC (`lyrics.lrc`, IDs `L001`–`L004`) without fabricating word timestamps.
- **Cross-song recipe reuse (zero engine changes):** Directly instantiates [kinetic-transit-chase](../../skills/versecut/references/recipes/kinetic-transit-chase.md) (`station-train` → `alley-lantern` → `rooftop-dawn` → `starlight-horizon`, framing `wide → medium → closeup → wide`, single climax `PUNCH: 0.024` bound to the observed `7.50 s` drop hit).
- **External alignment sample:** Includes `alignment-provider-sample.json` (Whisper-style JSON with one intentionally missing word `night,` in `L003` to demonstrate honest `unresolved` reporting via `versecut align`).

## Quick Verification Commands

```bash
# Validate & lint both aspects (16:9 and 9:16)
node skills/versecut/core/cli.mjs validate --project examples/midnight-express-en --json
node skills/versecut/core/cli.mjs lint --project examples/midnight-express-en --aspects 16:9,9:16 --only camera,sync,layout --json
node skills/versecut/core/cli.mjs validate --project examples/midnight-express-en --storyboard examples/midnight-express-en/storyboard.portrait.v3.json --json

# Normalize external Whisper candidate timings (read-only; unresolved word stays explicit)
node skills/versecut/core/cli.mjs align \
  --audio examples/midnight-express-en/audio/midnight-express.ogg \
  --lyrics examples/midnight-express-en/lyrics.lrc \
  --from examples/midnight-express-en/alignment-provider-sample.json \
  --duration 16 \
  --out work/midnight-express-alignment.v1.json --json
```
