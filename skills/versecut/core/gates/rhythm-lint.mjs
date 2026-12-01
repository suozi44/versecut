import { ffmpeg, probe } from '../utils/media.mjs';
import { invariant, round } from '../utils/io.mjs';
export async function lintRhythm(file, { sampleFps, maxStillSec = 1.5, allowBlack = [] } = {}) {
  const info = await probe(file);
  invariant(info.video, 'No video stream');
  const [num, den] = info.video.avg_frame_rate.split('/').map(Number);
  sampleFps ??= num / den;
  invariant(Number.isFinite(sampleFps) && sampleFps > 0 && sampleFps <= 240, 'Invalid rhythm sampling rate');
  const w = 80,
    h = 44,
    size = w * h,
    { stdout: b } = await ffmpeg(
      [
        '-loglevel',
        'error',
        '-i',
        file,
        '-an',
        '-vf',
        `fps=${sampleFps},scale=${w}:${h}:flags=area,format=gray`,
        '-f',
        'rawvideo',
        '-threads',
        '1',
        'pipe:1',
      ],
      { durationSec: info.durationSec, maxBytes: 512 * 1024 ** 2 },
    );
  const frames = Math.floor(b.length / size);
  invariant(frames > 0, 'No visual frames decoded');
  const issues = [];
  let dead = 0,
    black = null,
    longest = 0;
  function finishBlack(end) {
    if (black !== null) {
      issues.push({
        kind: 'unexpected-black',
        startSec: round(black / sampleFps),
        endSec: round(end / sampleFps),
      });
      black = null;
    }
  }
  function finishStill(end) {
    longest = Math.max(longest, dead / sampleFps);
    if (dead / sampleFps > maxStillSec)
      issues.push({
        kind: 'still',
        startSec: round((end - dead - 1) / sampleFps),
        endSec: round((end - 1) / sampleFps),
      });
    dead = 0;
  }
  for (let i = 0; i < frames; i++) {
    let dark = 0,
      change = 0,
      changed = 0,
      drift = 0;
    const base = i * size;
    for (let j = 0; j < size; j++) {
      const x = b[base + j];
      if (x < 16) dark++;
      drift += Math.max(
        0,
        Math.abs(x - b[Math.max(0, i - Math.max(1, Math.round(sampleFps * 0.25))) * size + j]) - 2,
      );
      if (i) {
        const d = Math.abs(x - b[base + j - size]);
        change += Math.max(0, d - 2);
        if (d >= 8) changed++;
      }
    }
    const t = i / sampleFps;
    if (dark / size > 0.985 && !allowBlack.some((r) => t >= r.startSec && t < r.endSec)) {
      black ??= i;
    } else finishBlack(i);
    if (i && change / size < 0.7 && changed / size < 0.012 && drift / size < 0.7) dead++;
    else finishStill(i);
  }
  finishStill(frames);
  finishBlack(frames);
  return { passed: !issues.length, issues, frames, sampleFps, longestStillSec: round(longest) };
}
