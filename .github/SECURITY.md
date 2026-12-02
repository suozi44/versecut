# Security Policy & Local Footprint

## What Versecut touches on your machine

Versecut is designed to run locally and predictably:

- **Core runtime (`skills/versecut/`):** Pure Node.js `>= 18` ESM with zero core `npm install` runtime dependencies and zero Python requirement.
- **Local processes spawned:** Only local `ffmpeg` / `ffprobe` and a local Chrome/Edge/Chromium headless process bound strictly to `127.0.0.1` (loopback only, ephemeral port, temporary profile under OS temp directory cleaned up on exit or crash).
- **Files written:** Only inside the explicit `--project`, `--out`, `--out-dir`, `--cache-dir`, or OS temporary browser profile directories you specify. Source audio, storyboards, and beat files are protected against accidental overwrite (`protectOutput`).
- **Network behavior:** Core CLI commands (`doctor`, `init`, `lyrics`, `analyze`, `beat-click`, `validate`, `stills`, `render`, `export`, `mix`, `lint`, `review`, `gallery`, `preview`, `review-plan`, `align`) make **zero outbound network requests** and never upload your audio, lyrics, or rendered videos. Optional song-background research during agent prompting uses only whatever web tools the host agent explicitly authorizes.
- **No automatic model downloads:** Versecut never silently downloads weights, third-party binaries, or npm packages during core execution. Optional Remotion export (`--engine remotion --export-only`) writes an isolated project folder; installing Remotion inside that folder is always an explicit user action.

## Supported Versions

Security and reliability fixes are provided on the latest `3.x` release on `main`.

## Reporting a Vulnerability

If you discover a security issue (such as path traversal in the loopback stage server or local MCP adapter, command injection via media metadata/paths, or unintended file overwrite), please **do not** open a public issue with exploit details.

Instead, report it privately via GitHub Security Advisories on [`suozi44/versecut`](https://github.com/suozi44/versecut/security/advisories/new) with reproduction steps and affected commit SHA. We aim to acknowledge reports within 72 hours and ship a verified regression test alongside any fix.
