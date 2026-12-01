import fs from 'node:fs/promises';
import path from 'node:path';
import { workerData, parentPort } from 'node:worker_threads';
import { openStageBrowser } from './browser.mjs';
import { assert709, colorTags, findTool, ffmpeg, launch, probe } from '../utils/media.mjs';
import { invariant, withTempOutput, safeError } from '../utils/io.mjs';

// Only decode on a byte mismatch. Windows GPU blur/scale may round a tiny
// number of channels by one code value even when the stage buffers match.
export function equivalentRgb(a, b) {
  if (!a.length || a.length !== b.length || a.length % 3) return false;
  let changed = 0;
  for (let i = 0; i < a.length; i += 3) {
    const delta = Math.max(
      Math.abs(a[i] - b[i]),
      Math.abs(a[i + 1] - b[i + 1]),
      Math.abs(a[i + 2] - b[i + 2]),
    );
    if (delta > 1) return false;
    if (delta) changed++;
  }
  return changed / (a.length / 3) < 0.001;
}
async function equivalentPng(a, b) {
  if (a.equals(b)) return true;
  if (!a.subarray(16, 24).equals(b.subarray(16, 24))) return false;
  const { stdout } = await ffmpeg(
    [
      '-loglevel',
      'error',
      '-f',
      'image2pipe',
      '-vcodec',
      'png',
      '-i',
      'pipe:0',
      '-frames:v',
      '2',
      '-threads',
      '1',
      '-pix_fmt',
      'rgb24',
      '-f',
      'rawvideo',
      'pipe:1',
    ],
    { input: Buffer.concat([a, b]) },
  );
  const n = a.readUInt32BE(16) * a.readUInt32BE(20) * 3;
  return stdout.length === 2 * n && equivalentRgb(stdout.subarray(0, n), stdout.subarray(n));
}
export async function writeFrame(input, png, finished) {
  try {
    await new Promise((res, rej) => input.write(png, (e) => (e ? rej(e) : res())));
  } catch (e) {
    input.destroy();
    await finished;
    throw e;
  }
}
async function encode(stage, job, o) {
  const file = path.join(o.cache, job.name);
  await withTempOutput(file, async (tmp) => {
    const args = [
      '-hide_banner',
      '-loglevel',
      'error',
      '-nostdin',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      o.fps,
      '-vcodec',
      'png',
      '-i',
      'pipe:0',
      '-an',
      '-vf',
      `scale=${o.width}:${o.height}:out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709`,
      '-c:v',
      'libx264',
      '-threads',
      '2',
      '-preset',
      'veryfast',
      '-x264-params',
      'colorprim=bt709:transfer=bt709:colormatrix=bt709',
      '-crf',
      o.crf,
      ...colorTags,
      '-video_track_timescale',
      o.fps * 1000,
      tmp,
    ];
    const proc = launch(findTool('ffmpeg'), args, { stdio: ['pipe', 'ignore', 'pipe'] });
    let stderr = '';
    proc.stderr.on('data', (b) => {
      stderr = (stderr + b).slice(-1200);
    });
    proc.stdin.on('error', () => {});
    const finished = new Promise((resolve, reject) => {
      proc.once('error', reject);
      proc.once('close', (code) =>
        code === 0 ? resolve() : reject(new Error(`Frame encoder ${code}: ${stderr}`)),
      );
    });
    finished.catch(() => {});
    try {
      for (let f = job.first; f < job.end; f++) {
        invariant(!Atomics.load(o.abort, 0), 'Peer worker aborted');
        await stage.seek(f);
        const png = await stage.still(Math.min(1, o.width / stage.meta.width));
        if (o.verifyFrames) {
          invariant((await stage.layout()).frame === f, `Stage did not seek to frame ${f}`);
          await stage.seek(f);
          invariant(
            await equivalentPng(png, await stage.still(Math.min(1, o.width / stage.meta.width))),
            `Non-deterministic frame ${f}`,
          );
        }
        await writeFrame(proc.stdin, png, finished);
      }
      proc.stdin.end();
      await finished;
    } finally {
      proc.stdin.destroy();
      if (proc.exitCode === null) proc.kill();
      await finished.catch(() => {});
    }
    const v = (await probe(tmp)).video;
    assert709(v, job.end - job.first);
    invariant(v.width === o.width && v.height === o.height, 'Chunk dimensions mismatch');
  });
  return (await fs.stat(file)).size;
}
async function main(o) {
  const stage = await openStageBrowser(o);
  try {
    invariant(
      stage.meta.totalFrames === o.totalFrames && Math.abs(stage.meta.durationSec - o.duration) < 0.001,
      'Stage duration/totalFrames disagree with storyboard',
    );
    let message = { type: 'ready' };
    for (;;) {
      const next = new Promise((resolve) => parentPort.once('message', resolve));
      parentPort.postMessage(message);
      const { job } = await next;
      if (!job || Atomics.load(o.abort, 0)) break;
      const bytes = await encode(stage, job, o);
      message = { type: 'done', job, bytes };
    }
  } finally {
    await stage.close().catch((e) => process.emitWarning(e.message));
  }
}
if (parentPort && workerData)
  main(workerData).catch((e) => {
    parentPort.postMessage({ type: 'error', message: safeError(e) });
    process.exitCode = 1;
  });
