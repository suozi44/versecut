import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { assert709, probe, verifyFrameClock } from '../utils/media.mjs';
import {
  invariant,
  protectOutput,
  readJsonSafe,
  shaFile,
  exists,
  withTempOutput,
  writeJson,
  round,
} from '../utils/io.mjs';
import { muxVerified } from './loudness-offset.mjs';
import { mixAudio } from './foley-mixer.mjs';
// A subset picture needs proof of which source interval it represents. Never use
// stale measurements or an adjacent movie's report as the reference for a new encode.
export async function pictureRange(project, video) {
  const p = project,
    info = await probe(video),
    v = info.video;
  invariant(v, 'Input has no video');
  const frames = Number(v.nb_frames),
    [n, d] = v.avg_frame_rate.split('/').map(Number);
  invariant(
    Number.isSafeInteger(frames) && frames > 0 && Math.abs(n / d - p.fps) < 0.01,
    'Picture frame count/fps disagrees with storyboard',
  );
  if (await exists(video + '.json')) {
    const r = await readJsonSafe(video + '.json');
    invariant(
      r.videoSha256 === (await shaFile(video)) &&
        r.audioSha256 === p.board.audio.sha256 &&
        r.frames === frames &&
        r.fps === p.fps,
      'Picture provenance SHA/frames/fps mismatch',
    );
    const first = r.firstFrame,
      local = first / p.fps,
      duration = r.clipDurationSec,
      start = p.board.audio.sourceOffsetSec + local;
    invariant(
      Number.isSafeInteger(first) &&
        first >= 0 &&
        Number.isFinite(duration) &&
        duration > 0 &&
        Number.isFinite(r.sourceOffsetSec) &&
        Math.abs(r.sourceOffsetSec - start) < 1e-5 &&
        Math.abs(duration - frames / p.fps) <= 0.501 / p.fps &&
        local + duration <= p.duration + 0.00001,
      'Picture provenance interval mismatch',
    );
    return { info, first, local, start, duration };
  }
  invariant(
    frames === Math.max(1, Math.round(p.duration * p.fps)),
    'Subset picture requires a matching render provenance sidecar',
  );
  return { info, first: 0, local: 0, start: p.board.audio.sourceOffsetSec, duration: p.duration };
}
export async function mixPicture({ project: p, video, out, foley = false }) {
  invariant(path.extname(out).toLowerCase() === '.mp4', 'Movie master output must be .mp4');
  await protectOutput(out, [video, p.audio]);
  const { info, first, local, start, duration } = await pictureRange(p, video),
    frames = Number(info.video.nb_frames);
  assert709(info.video, frames);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mv-master-'));
  try {
    let source = p.audio,
      offset = start,
      fx = null;
    const storyStart = p.board.range.startSec + local;
    if (foley) {
      source = path.join(dir, 'mix.wav');
      offset = 0;
      fx = await mixAudio({
        audio: p.audio,
        out: source,
        sourceOffsetSec: start,
        duration,
        rangeStart: storyStart,
        projectRoot: p.root,
        enabled: true,
        events: p.board.optionalFoley.filter(
          (e) => e.atSec >= storyStart && e.atSec < storyStart + duration,
        ),
      });
    }
    const sound = await withTempOutput(out, async (tmp) => {
      const audit = await muxVerified({
        video,
        audio: source,
        out: tmp,
        sourceOffsetSec: offset,
        duration,
        reference: p.audio,
        referenceStart: start,
        fps: p.fps,
      });
      assert709((await probe(tmp)).video, frames);
      await verifyFrameClock(tmp, p.fps, frames);
      return audit;
    });
    const result = {
      schemaVersion: 3,
      file: path.basename(out),
      videoSha256: await shaFile(out),
      audioSha256: p.board.audio.sha256,
      sourceOffsetSec: round(start),
      clipDurationSec: round(duration),
      firstFrame: first,
      frames,
      fps: p.fps,
      sound,
      ...(fx ? { foley: fx } : {}),
    };
    await writeJson(out + '.json', result);
    return result;
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}
