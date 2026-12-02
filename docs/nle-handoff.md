# Universal NLE Handoff Guide (`versecut export --format edit-kit`)

When you want to finish color grading, typography tweaks, or multi-track mixing inside a traditional non-linear editor (**Premiere Pro**, **DaVinci Resolve**, **Final Cut Pro**, or **Jianying / CapCut**), export a portable, verified **Edit Kit** instead of fighting fragile editor-specific draft databases.

> **Honest boundary:** Versecut never writes directly into any third-party editor's live draft library (such as Jianying's local draft database). Instead, `edit-kit` hands off standard, lossless, checksummed media and timeline files that remain portable even after moving or renaming the folder.

---

## 1. Export Command

```bash
# Full project edit kit (clean video + dry vocal WAV + aligned SRT + shot sheet + manifest)
node skills/versecut/core/cli.mjs export \
  --project skills/versecut/showcase/rainy-window-song \
  --format edit-kit \
  --out-dir work/rainy-window-edit-kit \
  --workers 2 \
  --json

# Fast clip handoff with isolated organic foley stem
node skills/versecut/core/cli.mjs export \
  --project skills/versecut/showcase/rainy-window-song \
  --format edit-kit \
  --clip 0:8 \
  --foley \
  --out-dir work/rainy-window-clip-kit \
  --json
```

> **Note on `--no-subtitles` vs `--picture-only`:**
> - `render --picture-only` renders **with burned-in diegetic subtitles** and no audio stream.
> - `render --no-subtitles` explicitly suppresses `#subtitle-layer` while preserving all 5 optical art/camera/FX layers.
> - `export --format edit-kit` uses both (`pictureOnly: true, noSubtitles: true`) so editors get a genuinely clean plate plus editable SRT subtitles.

---

## 2. Exported Directory Layout

Every path inside `manifest.v1.json` is relative to the kit root — moving or zipping the folder never breaks checksum verification:

| File | Role | Alignment / Integrity Contract |
|---|---|---|
| `video-clean.mp4` | H.264 BT.709 clean video plate (no burned-in subtitles, no audio stream) | Exact `fps`, `width × height`, BT.709 three-tag checked |
| `audio-vocal-dry.wav` | Lossless dry original vocal clip trimmed to the exact exported span | Duration matches `video-clean.mp4` within `≤ 1 / fps` (≤ 1 frame) |
| `audio-foley-stem.wav` | *(Optional)* Isolated organic foley bus (`300–3500 Hz` vocal-band ducked) | Only generated when `--foley` is passed and `optionalFoley` is non-empty (`null` otherwise) |
| `subtitles.srt` | UTF-8 synchronized SRT starting at clip-local `00:00:00,000` | Matches clip window within `≤ 1 / fps`; re-parseable by `lyrics-parser.mjs` |
| `shot-sheet.csv` | Human-readable NLE shot & cut table (`startTC`, `endTC`, `styleId`, `framing`, `sceneType`, `transitionOut`, `lyricIds`, `plainMeaning`) | Clip-local timecodes for marker import or editorial notes |
| `shot-sheet.json` | Machine-readable shot & lyric handoff structure | Zero host-specific absolute paths |
| `manifest.v1.json` | Schema v1 checksum manifest (`sha256` & `bytes` for every exported file + source project digests) | Portable across OS / spaces / CJK directory moves |

---

## 3. Importing Into Your NLE (3 Steps)

1. **Create a timeline matching `manifest.v1.json → spec`:** set sequence resolution (`width × height`) and frame rate (`fps`, e.g. `30 fps`, Rec.709 color space).
2. **Drop tracks aligned at `00:00:00:00`:**
   - **V1:** `video-clean.mp4`
   - **A1:** `audio-vocal-dry.wav`
   - **A2 (optional):** `audio-foley-stem.wav` (adjust foley trim cleanly without ever touching dry vocals)
   - **Subtitle / Caption Track:** import `subtitles.srt` (Premiere Captions, DaVinci Resolve Subtitle Track, Final Cut Pro Captions, or Jianying / CapCut Local Subtitles).
3. **Reference cuts & intent:** open `shot-sheet.csv` alongside your timeline to inspect exact shot boundaries, transitions, and plain-language lyric intents.

---

## 4. Verifying Portability After Transfer

After copying or renaming the kit folder (even into paths with spaces or CJK characters), verify that every relative file listed in `manifest.v1.json` still matches its recorded SHA-256 digest before starting the edit.
