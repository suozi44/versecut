import { fontFingerprint } from '../utils/fonts.mjs';
import os from 'node:os';
import net from 'node:net';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { trackResource, killTree, releaseProfile } from '../utils/process-registry.mjs';
import { getAspectGeometry } from '../../runtime/motion.mjs';
import path from 'node:path';
import fs from 'node:fs/promises';
import { Worker } from 'node:worker_threads';
import { randomUUID } from 'node:crypto';
import { openStageBrowser } from './browser.mjs';
import { cacheKey, loadProject, startStageServer, stageOptions } from './project.mjs';
import {
  invariant,
  readJsonSafe,
  shaFile,
  writeJson,
  exists,
  atomicWrite,
  withTempOutput,
  round,
  protectOutput,
  preflightOutput,
} from '../utils/io.mjs';
import { findTool, ffmpeg, probe, assert709, verifyFrameClock } from '../utils/media.mjs';
import { muxVerified } from '../audio/loudness-offset.mjs';
import { mixAudio } from '../audio/foley-mixer.mjs';

export function frameRange(duration, fps, clip) {
  const total = Math.max(1, Math.round(duration * fps));
  if (!clip) return [0, total];
  const spec =
    clip === true
      ? [0, Math.min(duration, 8)]
      : Array.isArray(clip)
        ? clip
        : String(clip).split(':').map(Number);
  const [a, b] = spec.length === 1 ? [0, spec[0]] : spec;
  invariant(
    spec.length <= 2 &&
      Number.isFinite(a) &&
      Number.isFinite(b) &&
      a >= 0 &&
      b > a &&
      b <= duration + 0.000001,
    '--clip requires output-local start:end within the storyboard',
  );
  const first = Math.round(a * fps),
    end = Math.min(total, Math.round(b * fps));
  invariant(end > first, 'Clip shorter than one frame');
  return [first, end];
}
export async function renderStills(opts = {}) {
  const p = await loadProject(opts),
    server = await startStageServer(p);
  try {
    const stage = await openStageBrowser(stageOptions(p, server, opts));
    try {
      const frames = opts.frames ?? [0],
        dir = path.resolve(opts.outDir ?? path.join(p.root, 'stills')),
        files = [];
      for (const f of [...new Set(frames)]) {
        await stage.seek(f);
        const name = `frame-${String(f).padStart(7, '0')}.png`;
        await atomicWrite(path.join(dir, name), await stage.still());
        files.push(name);
      }
      return { frames: files, meta: stage.meta };
    } finally {
      await stage.close().catch((e) => process.emitWarning(e.message));
    }
  } finally {
    await server.close().catch((e) => process.emitWarning(e.message));
  }
}
async function runWorker(data, next, onDone, fail) {
  const w = new Worker(new URL('./chunk-worker.mjs', import.meta.url), { workerData: data, execArgv: [] });
  const resources = new Map();
  let error,
    chain = Promise.resolve();
  const stop = (e) => {
    error ??= e;
    fail(e);
    w.postMessage({ job: null });
  };
  await new Promise((resolve, reject) => {
    w.on('message', (m) => {
      if (m.type === 'resource') {
        trackResource(m.kind, m.value, m.add, false);
        if (m.add) resources.set(m.value, m.kind);
        else resources.delete(m.value);
      } else if (m.type === 'error') stop(new Error(m.message));
      else if (m.type === 'ready' || m.type === 'done') {
        chain = chain
          .then(async () => {
            if (m.type === 'done') await onDone(m);
            w.postMessage({ job: next() });
          })
          .catch(stop);
      }
    });
    w.once('error', stop);
    w.once('exit', async (code) => {
      await chain;
      for (const [v, k] of resources) {
        if (k === 'pid') {
          killTree(v);
          trackResource(k, v, false, false);
        }
      }
      for (const [v, k] of resources) if (k === 'dir') await releaseProfile(v);
      if (error || code) {
        const e = error ?? new Error(`Render worker exited ${code}`);
        fail(e);
        reject(e);
      } else resolve();
    });
  });
}
async function repairJournal(file) {
  if (!(await exists(file))) return;
  const fd = await fs.open(file, 'r+');
  try {
    const size = (await fd.stat()).size;
    let end = size;
    const buf = Buffer.alloc(4096);
    while (end > 0) {
      const n = Math.min(end, buf.length);
      await fd.read(buf, 0, n, end - n);
      const lf = buf.subarray(0, n).lastIndexOf(10);
      if (lf >= 0) {
        if (end - n + lf + 1 < size) await fd.truncate(end - n + lf + 1);
        return;
      }
      end -= n;
    }
    if (size) await fd.truncate(0);
  } finally {
    await fd.close();
  }
}
// Serialize short file ownership changes with a process-death-safe OS mutex.
// A hash collision merely serializes two otherwise independent acquisitions.
async function lockMutation(cache, fn) {
  let name = path.join(await fs.realpath(path.dirname(cache)), path.basename(cache));
  if (process.platform === 'win32') name = name.toLowerCase();
  const port = 31000 + (createHash('sha256').update(name).digest().readUInt16BE() % 15000);
  const server = net.createServer((c) => c.destroy());
  for (let n = 0; ; n++) {
    try {
      await new Promise((yes, no) => {
        const ok = () => {
            server.off('error', bad);
            yes();
          },
          bad = (e) => {
            server.off('listening', ok);
            no(e);
          };
        server.once('error', bad).once('listening', ok).listen({ host: '127.0.0.1', port, exclusive: true });
      });
      break;
    } catch (e) {
      if (e.code !== 'EADDRINUSE' || n >= 100) throw e;
      await delay(15 + Math.random() * 30);
    }
  }
  try {
    return await fn();
  } finally {
    await new Promise((r) => server.close(r));
  }
}
export async function getLock(cache, { forceUnlock = false } = {}) {
  const file = path.join(cache, 'render.lock'),
    owner = {
      pid: process.pid,
      host: os.hostname(),
      nonce: randomUUID(),
      startedAt: new Date().toISOString(),
    };
  const read = async () => {
    try {
      return JSON.parse(await fs.readFile(file, 'utf8'));
    } catch (e) {
      if (e instanceof SyntaxError || e.code === 'ENOENT') return null;
      throw e;
    }
  };
  await lockMutation(cache, async () => {
    await fs.mkdir(cache, { recursive: true });
    const old = await read();
    const stat = await fs.stat(file).catch((e) => {
      if (e.code !== 'ENOENT') throw e;
    });
    if (stat) {
      let live =
        old?.host === owner.host &&
        Number.isSafeInteger(old.pid) &&
        old.pid > 0 &&
        Date.now() - stat.mtimeMs <= 30000;
      if (live)
        try {
          process.kill(old.pid, 0);
        } catch (e) {
          live = e.code !== 'ESRCH';
        }
      invariant(
        forceUnlock || !live,
        `Another process owns ${file}; use --force-unlock only after verifying the owner`,
      );
      // On Windows / Node 18, unlinking a file with an open handle leaves it delete-pending (EPERM on recreate).
      // Closing the handle immediately after write + moving stale lock aside before unlink avoids delete-pending races.
      const stale = `${file}.stale-${randomUUID()}`;
      try {
        await fs.rename(file, stale);
        await fs.unlink(stale).catch(() => {});
      } catch (e) {
        if (e.code !== 'ENOENT') {
          await fs.unlink(file).catch((u) => {
            if (u.code !== 'ENOENT') throw u;
          });
        }
      }
    }
    const fd = await fs.open(file, 'wx');
    try {
      await fd.writeFile(JSON.stringify(owner));
    } finally {
      await fd.close();
    }
    invariant((await read())?.nonce === owner.nonce, 'Lost render.lock ownership');
  });
  let released = false;
  const heartbeat = setInterval(() => {
    if (released) return;
    read()
      .then((cur) => {
        if (released || cur?.nonce !== owner.nonce) return;
        const now = new Date();
        return fs.utimes(file, now, now);
      })
      .catch((e) => {
        if (e.code !== 'ENOENT') process.emitWarning(e.message);
      });
  }, 5000);
  heartbeat.unref();
  return async () => {
    released = true;
    clearInterval(heartbeat);
    await lockMutation(cache, async () => {
      if ((await read())?.nonce === owner.nonce) {
        await fs.unlink(file).catch((e) => {
          if (e.code !== 'ENOENT') throw e;
        });
      }
    });
  };
}
export async function pruneCache(root, keep, maxBytes) {
  if (maxBytes == null) return;
  invariant(Number.isFinite(maxBytes) && maxBytes >= 0, 'Invalid cache size limit');
  const base = await fs.realpath(root),
    candidates = [];
  let total = 0;
  for (const item of await fs.readdir(base, { withFileTypes: true })) {
    if (!item.isDirectory() || !/^[a-f0-9]{64}$/.test(item.name)) continue;
    const dir = path.join(base, item.name),
      files = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    if (!files.some((e) => e.name === 'events.ndjson') || files.some((e) => !e.isFile())) continue;
    const stats = await Promise.all(files.map((e) => fs.stat(path.join(dir, e.name)).catch(() => null)));
    const bytes = stats.reduce((a, s) => a + (s?.size ?? 0), 0);
    total += bytes;
    if (item.name !== keep)
      candidates.push({ dir, bytes, time: Math.max(...stats.map((s) => s?.mtimeMs ?? 0)) });
  }
  for (const { dir, bytes } of candidates.sort((a, b) => a.time - b.time)) {
    if (total <= maxBytes) break;
    await lockMutation(dir, async () => {
      if (await exists(path.join(dir, 'render.lock'))) return;
      const real = await fs.realpath(dir).catch(() => null);
      if (real !== dir || path.dirname(real) !== base) return;
      // Only delete recognized render artifacts. Never recursively remove user data.
      const files = await fs.readdir(real, { withFileTypes: true });
      if (
        files.some(
          (e) =>
            !e.isFile() ||
            !/^(?:events\.ndjson|concat\.txt|picture\.mp4|part-[0-9]+\.mp4(?:\.json)?)$/.test(e.name),
        )
      )
        return;
      for (const e of files) await fs.unlink(path.join(real, e.name));
      await fs.rmdir(real);
      total -= bytes;
    });
  }
}
export async function renderVideo(opts = {}) {
  const p = await loadProject(opts),
    aspect = opts.aspect ?? p.board.aspect,
    geom = getAspectGeometry(aspect),
    fps = p.fps,
    totalFrames = Math.max(1, Math.round(p.duration * fps)),
    [first, end] = frameRange(p.duration, fps, opts.clip);
  const side = opts.shortSide ?? (opts.clip ? 540 : 1080),
    width = Math.round((side * geom.width) / Math.min(geom.width, geom.height) / 2) * 2,
    height = Math.round((side * geom.height) / Math.min(geom.width, geom.height) / 2) * 2;
  const workers = opts.workers ?? 2,
    chunkFrames = opts.chunkFrames ?? Math.max(1, Math.round(fps * 2)),
    crf = opts.crf ?? 18;
  invariant(
    (opts.cacheMaxGb == null || (Number.isFinite(opts.cacheMaxGb) && opts.cacheMaxGb >= 0)) &&
      Number.isInteger(side) &&
      side > 0 &&
      side % 2 === 0 &&
      side <= 4320 &&
      Number.isInteger(workers) &&
      workers >= 1 &&
      workers <= 16 &&
      Number.isInteger(chunkFrames) &&
      chunkFrames >= 1 &&
      Number.isInteger(crf) &&
      crf >= 0 &&
      crf <= 51,
    'Invalid dimensions/workers/chunkFrames/CRF',
  );
  const binaryKey = await Promise.all(
    ['browser', 'ffmpeg'].map(async (k) => {
      const st = await fs.stat(findTool(k));
      return [k, st.size, st.mtimeMs];
    }),
  );
  const noSubtitles = Boolean(opts.noSubtitles);
  const key = await cacheKey(p, {
    noSubtitles,
    aspect,
    styleId: opts.styleId ?? p.board.style.styleId,
    fps,
    width,
    height,
    first,
    end,
    chunkFrames,
    crf,
    binaryKey,
    verifyFrames: !!opts.verifyFrames,
    fontFingerprint: await fontFingerprint(),
    platform: process.platform,
  });
  const cache = path.join(path.resolve(opts.cacheDir ?? path.join(p.root, '.mv-cache')), key);
  await fs.mkdir(cache, { recursive: true });
  const unlock = await getLock(cache, opts);
  const out = path.resolve(opts.out ?? path.join(p.root, opts.clip ? 'preview.mp4' : 'master.mp4')),
    journal = path.join(cache, 'events.ndjson');
  let server;
  try {
    await protectOutput(out, [
      p.audio,
      opts.storyboardPath ?? path.join(p.root, 'storyboard.v3.json'),
      opts.beatsPath ?? path.join(p.root, 'beat-events.v3.json'),
    ]);
    invariant(path.extname(out).toLowerCase() === '.mp4', 'Render output must be .mp4');
    await preflightOutput(out);
    await repairJournal(journal);
    const jobs = [],
      pending = [];
    for (let f = first, i = 0; f < end; f += chunkFrames, i++) {
      const job = {
        index: i,
        first: f,
        end: Math.min(f + chunkFrames, end),
        name: `part-${String(i).padStart(5, '0')}.mp4`,
      };
      jobs.push(job);
      const media = path.join(cache, job.name);
      let valid = false;
      try {
        const cp = await readJsonSafe(media + '.json');
        valid =
          cp.key === key && cp.first === f && cp.end === job.end && cp.sha256 === (await shaFile(media));
        if (valid) assert709((await probe(media)).video, job.end - f);
      } catch {
        valid = false;
      }
      if (!valid) pending.push(job);
    }
    const resumed = jobs.length - pending.length;
    const append = (entry) => fs.appendFile(journal, JSON.stringify(entry) + '\n');
    await append({ event: 'start', first, end, resumed });
    if (pending.length) {
      server = await startStageServer(p);
      const base = stageOptions(p, server, { ...opts, aspect, noSubtitles }),
        n = Math.min(workers, pending.length);
      // Constant-size, per-chunk atomic checkpoints; append-only journal never rewrites earlier frames.
      const onDone = async ({ job, bytes }) => {
        const file = path.join(cache, job.name);
        await writeJson(file + '.json', { key, ...job, bytes, sha256: await shaFile(file) });
        await append({ event: 'chunk', first: job.first, end: job.end, bytes });
      };
      const abort = new Int32Array(new SharedArrayBuffer(4));
      let cursor = 0,
        firstError;
      const fail = (e) => {
        firstError ??= e;
        Atomics.store(abort, 0, 1);
      };
      const result = await Promise.allSettled(
        Array.from({ length: n }, (_, i) =>
          runWorker(
            {
              ...base,
              cache,
              fps,
              totalFrames,
              duration: p.duration,
              width,
              height,
              crf,
              abort,
              verifyFrames: !!opts.verifyFrames,
            },
            () => (Atomics.load(abort, 0) ? null : (pending[cursor++] ?? null)),
            onDone,
            fail,
          ),
        ),
      );
      const failed = result.find((r) => r.status === 'rejected');
      if (failed) throw firstError ?? failed.reason;
    }
    const listing = path.join(cache, 'concat.txt'),
      video = path.join(cache, 'picture.mp4');
    // The MP4 format duration can be rounded to milliseconds. Explicit frame-count
    // durations stop fractional chunks from accumulating drift across a long song.
    await atomicWrite(
      listing,
      jobs.map((j) => `file '${j.name}'\nduration ${((j.end - j.first) / fps).toFixed(9)}`).join('\n') + '\n',
    );
    await withTempOutput(video, (tmp) =>
      ffmpeg(
        ['-loglevel', 'error', '-f', 'concat', '-safe', '1', '-i', listing, '-an', '-c:v', 'copy', tmp],
        { durationSec: p.duration },
      ),
    );
    const t = first / fps,
      actualDuration = (end === totalFrames ? p.duration : end / fps) - t,
      offset = p.board.audio.sourceOffsetSec + t;
    let audio = p.audio,
      start = offset,
      foley = null;
    invariant(!(opts.foley && opts.pictureOnly), '--foley conflicts with --picture-only');
    if (opts.foley) {
      audio = path.join(cache, `mix-${randomUUID()}.wav`);
      start = 0;
    }
    try {
      if (opts.foley) {
        const storyStart = p.board.range.startSec + t;
        foley = await mixAudio({
          audio: p.audio,
          out: audio,
          sourceOffsetSec: offset,
          duration: actualDuration,
          enabled: true,
          projectRoot: p.root,
          events: p.board.optionalFoley.filter(
            (e) => e.atSec >= storyStart && e.atSec < storyStart + actualDuration,
          ),
          rangeStart: storyStart,
        });
      }
      let frameTiming;
      const sound = await withTempOutput(out, async (tmp) => {
        const result = opts.pictureOnly
          ? await fs.copyFile(video, tmp).then(() => null)
          : await muxVerified({
              video,
              audio,
              out: tmp,
              sourceOffsetSec: start,
              duration: actualDuration,
              reference: p.audio,
              referenceStart: offset,
              fps,
            });
        const info = await probe(tmp);
        assert709(info.video, end - first);
        frameTiming = await verifyFrameClock(tmp, fps, end - first);
        invariant(
          (opts.pictureOnly ? !info.audio : info.audio) &&
            info.video.width === width &&
            info.video.height === height,
          'Final stream layout mismatch',
        );
        return result;
      });
      const report = {
        schemaVersion: 3,
        file: path.basename(out),
        frameTiming,
        videoSha256: await shaFile(out),
        audioSha256: p.board.audio.sha256,
        sourceOffsetSec: round(offset),
        clipDurationSec: round(actualDuration),
        firstFrame: first,
        frames: end - first,
        fps,
        width,
        height,
        color: { matrix: 'bt709', transfer: 'bt709', primaries: 'bt709' },
        chunks: jobs.length,
        renderedChunks: pending.length,
        resumedChunks: resumed,
        workersUsed: Math.min(workers, pending.length),
        cacheKey: key,
        sound,
        ...(foley ? { foley } : {}),
      };
      await writeJson(out + '.json', report);
      await append({ event: 'complete', frames: end - first });
      return report;
    } finally {
      if (opts.foley && (await exists(audio))) await fs.unlink(audio);
    }
  } finally {
    if (server) await server.close().catch((e) => process.emitWarning(e.message));
    await unlock();
    if (opts.cacheMaxGb != null) await pruneCache(path.dirname(cache), key, opts.cacheMaxGb * 1024 ** 3);
  }
}
