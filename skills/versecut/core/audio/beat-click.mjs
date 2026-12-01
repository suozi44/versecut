import path from 'node:path';
import fs from 'node:fs/promises';
import os from 'node:os';
import { encodeWav } from './dsp.mjs';
import { ffmpeg, sliceArgs, probe } from '../utils/media.mjs';
import { invariant, withTempOutput, shaFile, protectOutput } from '../utils/io.mjs';
import { assertBinding } from '../schema/validate-storyboard.mjs';
export async function beatClick({ audio, storyboard, beats, out, grid = false }) {
  await protectOutput(out, [audio]);
  assertBinding(storyboard, beats);
  invariant((await shaFile(audio)) === beats.audioSha256, 'Click track source SHA-256 mismatch');
  const info = await probe(audio);
  invariant(
    info.audio &&
      beats.sourceOffsetSec >= 0 &&
      beats.clipDurationSec > 0 &&
      beats.sourceOffsetSec + beats.clipDurationSec <= info.durationSec + 0.002,
    'Click interval outside source',
  );
  const rate = 24000,
    duration = beats.clipDurationSec,
    bus = new Float32Array(Math.ceil(duration * rate));
  const times = grid
    ? beats.theoreticalGrid.beats
    : [
        ...new Set(
          ['downbeats', 'dropHits', 'climaxKicks', 'quietAccents']
            .flatMap((k) => beats.observed[k])
            .concat((beats.observed.onsets ?? []).map((e) => e.tSec)),
        ),
      ].sort((a, b) => a - b);
  for (const t of times) {
    for (let j = 0, i = Math.round(t * rate); j < rate * 0.035 && i + j < bus.length; j++) {
      const sec = j / rate;
      bus[i + j] += 0.07 * Math.sin(2 * Math.PI * 1250 * sec) * Math.exp(-130 * sec) * Math.min(1, j / 12);
    }
  }
  const ext = path.extname(out).toLowerCase();
  invariant(['.mp3', '.wav'].includes(ext), 'Click track needs WAV or MP3');
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'mv-click-'));
  try {
    const file = path.join(tmp, 'click.wav');
    await fs.writeFile(file, encodeWav([bus], rate));
    await withTempOutput(out, (d) =>
      ffmpeg([
        '-loglevel',
        'error',
        ...sliceArgs(beats.sourceOffsetSec, duration),
        '-i',
        audio,
        '-i',
        file,
        '-filter_complex',
        '[0:a][1:a]amix=inputs=2:duration=first:normalize=0[a]',
        '-map',
        '[a]',
        '-c:a',
        ext === '.mp3' ? 'libmp3lame' : 'pcm_s24le',
        d,
      ]),
    );
    return { count: times.length, source: grid ? 'theoreticalGrid' : 'observed', file: path.basename(out) };
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}
