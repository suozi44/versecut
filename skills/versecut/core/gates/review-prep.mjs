import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { ffmpeg, probe, colorTags, findTool, run } from '../utils/media.mjs';
import { invariant, round, writeJson, withTempOutput } from '../utils/io.mjs';
import { measureLoudness } from '../audio/loudness-offset.mjs';
import { importLyrics, timestamp } from '../audio/lyrics-parser.mjs';
export function parseTime(v) {
  const n = String(v).includes(':') ? timestamp(String(v)) : Number(v);
  invariant(String(v).trim() && Number.isFinite(n) && n >= 0, 'Invalid review timestamp');
  return n;
}
// Read presentation timestamps and select decoded frame ORDINALS. A fractional-rate
// or VFR frame must not silently turn into its neighbour through a rounded -ss seek.
async function presentationTimes(file, durationSec) {
  const { stdout } = await run(
    findTool('ffprobe'),
    [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_packets',
      '-show_entries',
      'packet=pts_time',
      '-of',
      'csv=p=0',
      file,
    ],
    { durationSec },
  );
  const times = stdout
    .toString()
    .split(/\r?\n/)
    .map((s) => s.match(/^(-?\d+(?:\.\d+)?)(?:,|$)/))
    .filter(Boolean)
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b);
  invariant(
    times.length && times.every((t, i) => i === 0 || t >= times[i - 1]),
    'Cannot establish presented video frame times',
  );
  const zero = times[0];
  return times.map((t) => t - zero);
}
function closest(times, t) {
  let lo = 0,
    hi = times.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (times[mid] < t) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && Math.abs(times[lo - 1] - t) <= Math.abs(times[lo] - t) ? lo - 1 : lo;
}
async function extract(video, frames, pattern, durationSec, scale = '') {
  for (let first = 0; first < frames.length; first += 300) {
    const batch = frames.slice(first, first + 300),
      select = batch.map((f) => `eq(n\\,${f})`).join('+');
    const encode = (mode) =>
      ffmpeg(
        [
          '-loglevel',
          'error',
          '-i',
          video,
          '-map',
          '0:v:0',
          '-an',
          '-vf',
          `select=${select}${scale ? ',' + scale : ''}`,
          ...mode,
          '-start_number',
          first,
          '-threads',
          '1',
          '-frames:v',
          batch.length,
          pattern,
        ],
        { durationSec },
      );
    try {
      await encode(['-fps_mode', 'passthrough']);
    } catch (e) {
      if (!/Unrecognized option 'fps_mode'|Option fps_mode not found/i.test(e.message)) throw e;
      await encode(['-vsync', '0']);
    }
  }
}
export async function prepareReview({ video, outDir, every = 5, srt, around = [], maxBytes = 7_000_000 }) {
  const p = await probe(video);
  invariant(p.video && p.audio, 'Review requires an audible video stream, not silent picture-only output');
  const sourceLevel = await measureLoudness(video);
  invariant(
    sourceLevel.truePeakDbtp !== null && sourceLevel.truePeakDbtp > -80,
    'Review source has no audible program',
  );
  const duration = p.durationSec,
    [n, d] = p.video.avg_frame_rate.split('/').map(Number),
    fps = n / d;
  invariant(Number.isFinite(fps) && fps > 0 && duration > 0, 'Invalid review source duration/rate');
  invariant(
    Number.isFinite(every) &&
      every > 0 &&
      Number.isSafeInteger(maxBytes) &&
      maxBytes > 0 &&
      maxBytes <= 7_000_000,
    'Invalid review cadence or byte cap',
  );
  await fs.mkdir(outDir, { recursive: true });
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mv-review-'));
  try {
    const portrait = p.video.height > p.video.width,
      scale = portrait ? '720:-2' : '-2:720',
      proxy = path.join(outDir, 'review-720p.mp4');
    const budget = Math.floor(((maxBytes * 8) / duration) * 0.91),
      audioRate = Math.min(96000, Math.max(24000, Math.floor(budget * 0.18)));
    let videoRate = Math.min(2400000, budget - audioRate);
    invariant(
      videoRate >= 20000,
      'Duration cannot fit a meaningful 720p audio/video proxy under requested byte cap',
    );
    const bytes = await withTempOutput(proxy, async (file) => {
      for (let i = 0; i < 5; i++) {
        await ffmpeg(
          [
            '-loglevel',
            'error',
            '-i',
            video,
            '-map',
            '0:v:0',
            '-map',
            '0:a:0',
            '-vf',
            `scale=${scale}:in_color_matrix=bt709:out_color_matrix=bt709,format=yuv420p`,
            '-c:v',
            'libx264',
            '-threads',
            '2',
            '-preset',
            'fast',
            '-b:v',
            videoRate,
            '-maxrate',
            videoRate,
            '-bufsize',
            videoRate * 2,
            ...colorTags,
            '-c:a',
            'aac',
            '-b:a',
            audioRate,
            '-movflags',
            '+faststart',
            file,
          ],
          { durationSec: duration },
        );
        const size = (await fs.stat(file)).size;
        if (size <= maxBytes) {
          const level = await measureLoudness(file);
          invariant(
            (await probe(file)).audio && level.truePeakDbtp !== null && level.truePeakDbtp > -80,
            'Proxy lost audible program',
          );
          return size;
        }
        videoRate = Math.floor(videoRate * (maxBytes / size) * 0.82);
        if (videoRate < 16000) break;
      }
      throw new Error('720p proxy exceeds strict byte cap');
    });
    const pts = await presentationTimes(video, duration),
      last = pts.length - 1,
      frames = new Set([0, last]),
      toFrame = (t) => closest(pts, t);
    for (let t = 0; t < duration; t += every) frames.add(toFrame(t));
    if (srt) {
      const cues = (await importLyrics(srt)).lyrics;
      for (const l of cues)
        if (l.startSec < duration && l.endSec > 0) frames.add(toFrame((l.startSec + l.endSec) / 2));
    }
    const evidence = [],
      nativeFrames = new Set();
    for (const t of around.map(parseTime)) {
      invariant(t < duration, 'Review evidence timestamp outside movie');
      const f = toFrame(t);
      nativeFrames.add(f);
      for (const a of [f - 1, f, f + 1]) if (a >= 0 && a <= last) frames.add(a);
    }
    const native = [...nativeFrames].sort((a, b) => a - b);
    await extract(video, native, path.join(dir, 'native-%07d.png'), duration);
    for (const [i, f] of native.entries()) {
      const filename = `evidence-f${String(f).padStart(7, '0')}.png`;
      await fs.copyFile(
        path.join(dir, `native-${String(i).padStart(7, '0')}.png`),
        path.join(outDir, filename),
      );
      evidence.push({ frame: f, tSec: round(pts[f]), file: filename });
    }
    const samples = [...frames].sort((a, b) => a - b),
      sheets = [];
    const pattern = path.join(dir, 'tile-%07d.png');
    await extract(
      video,
      samples,
      pattern,
      duration,
      'scale=240:180:in_color_matrix=bt709:force_original_aspect_ratio=decrease,pad=240:180:(ow-iw)/2:(oh-ih)/2',
    );
    for (let first = 0; first < samples.length; first += 48) {
      const group = samples.slice(first, first + 48),
        columns = Math.min(5, group.length),
        name = `contact-${String(sheets.length + 1).padStart(2, '0')}.png`;
      await ffmpeg([
        '-loglevel',
        'error',
        '-framerate',
        '1',
        '-start_number',
        first,
        '-i',
        pattern,
        '-vf',
        `tile=${columns}x${Math.ceil(group.length / columns)}:nb_frames=${group.length}:padding=2:color=black`,
        '-frames:v',
        '1',
        '-threads',
        '1',
        path.join(outDir, name),
      ]);
      sheets.push({ file: name, frames: group.map((f) => ({ frame: f, tSec: round(pts[f]) })) });
    }
    const report = {
      proxy: path.basename(proxy),
      bytes,
      maxBytes,
      audio: true,
      sourceWidth: p.video.width,
      sourceHeight: p.video.height,
      nativeAtLeast1080: Math.min(p.video.width, p.video.height) >= 1080,
      contactSheets: sheets,
      evidence,
    };
    await writeJson(path.join(outDir, 'review.v3.json'), report);
    return report;
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}
