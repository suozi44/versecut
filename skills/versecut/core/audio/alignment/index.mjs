import path from 'node:path';
import fs from 'node:fs/promises';
import { invariant, protectOutput, shaFile, readJsonSafe, writeJson } from '../../utils/io.mjs';
import { probe } from '../../utils/media.mjs';
import { importLyrics } from '../lyrics-parser.mjs';
import { normalizeAlignment } from './normalize.mjs';

export async function createAlignment({
  audio,
  lyrics,
  from,
  provider,
  providerVersion,
  timeBase,
  sourceOffsetSec = 0,
  duration,
  out,
  projectRoot = '.',
}) {
  invariant(audio && from, '--audio and --from required');
  const file = path.resolve(audio);
  invariant((await fs.stat(file)).isFile(), 'Audio input must be a local file');
  const info = await probe(file);
  invariant(info.audio && Number.isFinite(info.durationSec), 'Input must have a measurable audio stream');
  const format = path.extname(from).toLowerCase() === '.lrc' ? 'lrc' : 'json';
  const doc = normalizeAlignment({
    input: format === 'lrc' ? await fs.readFile(from, 'utf8') : await readJsonSafe(from),
    format,
    audio: { sha256: await shaFile(file), durationSec: info.durationSec, sourceOffsetSec },
    lyrics: lyrics ? (await importLyrics(lyrics, { durationSec: info.durationSec })).lyrics : undefined,
    clipDurationSec: duration ?? info.durationSec - sourceOffsetSec,
    timeBase,
    provider,
    providerVersion,
  });
  await protectArtifact(out, projectRoot, [file, lyrics, from]);
  await writeJson(out, doc);
  return doc;
}

export async function protectArtifact(out, root, inputs) {
  invariant(
    !/^storyboard(?:\..*)?\.json$/i.test(path.basename(out)),
    'Cannot replace a storyboard with an alignment artifact',
  );
  await protectOutput(out, [
    ...inputs,
    ...['storyboard.v3.json', 'storyboard.portrait.v3.json', 'beat-events.v3.json', 'lyrics.v3.json'].map(
      (name) => path.join(root, name),
    ),
  ]);
}
