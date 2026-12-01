import { SUPPORTED_ASPECTS } from '../../runtime/motion.mjs';
import path from 'node:path';
import fs from 'node:fs/promises';
import { exists, invariant, shaFile, writeJson, portable } from './io.mjs';
import { probe } from './media.mjs';
import { importLyrics } from '../audio/lyrics-parser.mjs';
import { STYLE_IDS } from '../schema/validate-storyboard.mjs';
export async function initProject({
  projectRoot = '.',
  audio,
  lyrics,
  title = 'Untitled lyric MV',
  aspect = '16:9',
  fps = 30,
  styleId = STYLE_IDS[0],
  start = 0,
  duration,
} = {}) {
  const root = path.resolve(projectRoot),
    boardFile = path.join(root, 'storyboard.v3.json');
  invariant(
    !(await exists(boardFile)) && !(await exists(path.join(root, 'lyrics.v3.json'))),
    'Refusing to overwrite an existing project',
  );
  invariant(
    SUPPORTED_ASPECTS.includes(aspect) &&
      STYLE_IDS.includes(styleId) &&
      Number.isInteger(fps) &&
      fps >= 12 &&
      fps <= 60,
    'Invalid aspect/style/fps',
  );
  let src = { path: 'assets/song.wav', sha256: null, durationSec: null, sourceOffsetSec: start };
  if (audio) {
    const p = await probe(audio);
    invariant(p.audio, 'Input must have an audio stream');
    duration ??= p.durationSec - start;
    invariant(
      start >= 0 && duration > 0 && start + duration <= p.durationSec + 0.001,
      'Selected range outside source',
    );
    src = {
      path:
        'assets/' +
        portable(
          path
            .basename(audio)
            .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
            .replace(/[. ]+$/g, '_')
            .replace(/^(?:con|prn|nul|aux|com[1-9]|lpt[1-9])(?=\.|$)/i, '_$&'),
        ),
      sha256: await shaFile(audio),
      durationSec: p.durationSec,
      sourceOffsetSec: start,
    };
  }
  const doc = lyrics
    ? await importLyrics(lyrics, { durationSec: src.durationSec ?? undefined })
    : { schemaVersion: 3, lyrics: [] };
  const end = duration != null ? start + duration : null;
  const rows = doc.lyrics
    .filter((l) => end == null || ((l.endSec ?? Infinity) > start && l.startSec < end))
    .map((l, i) => ({
      ...l,
      id: l.id ?? `L${i + 1}`,
      plainMeaning: l.plainMeaning ?? '',
      emotion: l.emotion ?? '',
      tier: l.tier ?? 'l1',
    }));
  invariant(
    rows.every((l) => l.startSec >= start && (end == null || (l.endSec != null && l.endSec <= end))),
    'Clip cuts through a lyric; choose phrase boundaries or edit the range explicitly',
  );
  await fs.mkdir(root, { recursive: true });
  if (audio) {
    const dest = path.join(root, src.path);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    if (path.resolve(audio) !== dest) {
      if (await exists(dest))
        invariant((await shaFile(dest)) === src.sha256, 'Existing source asset differs');
      else await fs.copyFile(audio, dest, 1);
    }
  }
  const board = {
    schemaVersion: 3,
    title,
    aspect,
    fps,
    range: { startSec: start, endSec: end },
    audio: src,
    style: { decision: 'adopt', styleId, overrides: {} },
    lyrics: rows,
    shots: [],
    cameraKeys: [],
    optionalFoley: [],
  };
  await writeJson(path.join(root, 'lyrics.v3.json'), doc);
  await writeJson(boardFile, board);
  return {
    created: ['storyboard.v3.json', 'lyrics.v3.json'],
    draft: true,
    lyrics: rows.length,
    next: 'Author plainMeaning, emotion, on-screen actions and shots from the vocals; analyze before validating. No word boundaries were invented.',
  };
}
