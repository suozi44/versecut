import http from 'node:http';
import { createHash } from 'node:crypto';
import { connectCdp } from '../../skills/versecut/core/render/websocket.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { getLock, pruneCache } from '../../skills/versecut/core/render/chunk-renderer.mjs';
import { renameWithRetry, safeError, withTempOutput } from '../../skills/versecut/core/utils/io.mjs';
import { equivalentRgb, writeFrame } from '../../skills/versecut/core/render/chunk-worker.mjs';
import { fontFingerprint } from '../../skills/versecut/core/utils/fonts.mjs';
import { mediaTimeout, sliceArgs, ffmpeg, findTool } from '../../skills/versecut/core/utils/media.mjs';
import { lintRhythm } from '../../skills/versecut/core/gates/rhythm-lint.mjs';
import { Worker } from 'node:worker_threads';
async function temp(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'versecut-regression-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 75 }));
  return dir;
}
const missing = (f) =>
  fs.stat(f).then(
    () => false,
    (e) => e.code === 'ENOENT',
  );
test('cache single winner under contention; corrupt, foreign, expired and dead leases are reclaimable', async (t) => {
  const dir = await temp(t),
    file = path.join(dir, 'render.lock');
  for (const content of [
    '',
    'garbage',
    JSON.stringify({ pid: 0, host: os.hostname() }),
    JSON.stringify({ pid: process.pid, host: 'other' }),
    JSON.stringify({ pid: 2000000000, host: os.hostname() }),
  ]) {
    await fs.writeFile(file, content);
    const unlock = await getLock(dir);
    const owner = JSON.parse(await fs.readFile(file));
    assert.equal(owner.pid, process.pid);
    assert.ok(owner.nonce && owner.startedAt);
    await unlock();
  }
  await fs.writeFile(file, JSON.stringify({ pid: process.pid, host: os.hostname() }));
  await fs.utimes(file, new Date(0), new Date(0));
  const rs = await Promise.allSettled(Array.from({ length: 12 }, () => getLock(dir)));
  const winners = rs.filter((r) => r.status === 'fulfilled');
  assert.equal(winners.length, 1);
  assert.match(rs.find((r) => r.status === 'rejected').reason.message, /render.lock.*force-unlock/);
  const old = winners[0].value,
    next = await getLock(dir, { forceUnlock: true });
  await old();
  assert.equal(await missing(file), false);
  await next();
  assert.equal(await missing(file), true);
});
test('recoverable Windows rename retries only on sharing errors, publication failure preserves completed bytes', async (t) => {
  const dir = await temp(t);
  let n = 0;
  const waits = [];
  await renameWithRetry('a', 'b', {
    rename: async () => {
      if (++n < 4) throw Object.assign(new Error('busy'), { code: 'EBUSY' });
    },
    wait: (ms) => waits.push(ms),
  });
  assert.deepEqual(waits, [15, 30, 60]);
  assert.equal(n, 4);
  const dest = path.join(dir, 'directory.mp4');
  await fs.mkdir(dest);
  await assert.rejects(
    withTempOutput(dest, (f) => fs.writeFile(f, 'finished')),
    (e) => Boolean(e.retainedPath && safeError(e).includes(path.basename(e.retainedPath))),
  );
  const [retained] = (await fs.readdir(dir)).filter((n) => n.startsWith('.'));
  assert.equal(await fs.readFile(path.join(dir, retained), 'utf8'), 'finished');
});
test('cache LRU preserves locks, current cache, symlinks/unknown data; font inventory invalidates cache', async (t) => {
  const dir = await temp(t),
    keys = ['a', 'b', 'c', 'd'].map((c) => c.repeat(64));
  for (const key of keys) {
    const d = path.join(dir, key);
    await fs.mkdir(d);
    await fs.writeFile(path.join(d, 'events.ndjson'), 'checkpoint');
  }
  await fs.writeFile(path.join(dir, keys[1], 'render.lock'), 'active');
  await fs.writeFile(path.join(dir, keys[3], 'user.png'), 'private');
  await pruneCache(dir, keys[2], 0);
  assert.equal(await missing(path.join(dir, keys[0])), true);
  for (const k of keys.slice(1)) assert.equal(await missing(path.join(dir, k)), false);
  const before = await fontFingerprint([dir]);
  await fs.writeFile(path.join(dir, 'fixture.otf'), 'font');
  assert.notEqual(await fontFingerprint([dir]), before);
});
test('encoder failure carries stderr, not EPIPE; pixel tolerance rejects widespread or >1 LSB differences', async () => {
  const pipe = { write: (_, cb) => cb(new Error('EPIPE')), destroy() {} },
    done = Promise.reject(new Error('Frame encoder 1: invalid encoder options'));
  done.catch(() => {});
  await assert.rejects(writeFrame(pipe, Buffer.alloc(0), done), /invalid encoder options/);
  const a = Buffer.alloc(30000),
    b = Buffer.from(a);
  b[99] = 1;
  assert.equal(equivalentRgb(a, b), true);
  b[99] = 2;
  assert.equal(equivalentRgb(a, b), false);
  b.fill(1);
  assert.equal(equivalentRgb(a, b), false);
});
test('12-minute grey stream completes rhythm pass; long jobs scale timeout; tiny seek uses decimal notation', async (t) => {
  const dir = await temp(t),
    video = path.join(dir, 'long.mkv');
  assert.equal(mediaTimeout(720), 2880000);
  assert.deepEqual(sliceArgs(1e-7, 1.25), ['-ss', '0.000000', '-t', '1.250000']);
  await ffmpeg([
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'color=gray:size=80x44:rate=2',
    '-t',
    '720',
    '-c:v',
    'ffv1',
    video,
  ]);
  const r = await lintRhythm(video, { maxStillSec: 721 });
  assert.equal(r.frames, 1440);
  assert.equal(r.passed, true);
});
test(
  'uncatchable owner death reaps a live Chromium, FFmpeg and the exact browser profile',
  { timeout: 30000 },
  async (t) => {
    const browser = new URL('../../skills/versecut/core/render/browser.mjs', import.meta.url).href,
      media = new URL('../../skills/versecut/core/utils/media.mjs', import.meta.url).href;
    const source = `import {openBrowser} from ${JSON.stringify(browser)};import {launch,findTool} from ${JSON.stringify(media)};const b=await openBrowser();const ff=launch(findTool('ffmpeg'),['-re','-f','lavfi','-i','anullsrc','-f','null','-'],{stdio:'ignore'});console.log(JSON.stringify({browser:b.pid,ff:ff.pid}));setInterval(()=>{},60000);`;
    const owner = spawn(process.execPath, ['--input-type=module', '-e', source], {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    t.after(() => {
      if (owner.exitCode === null && !owner.signalCode) owner.kill();
    });
    const lines = createInterface({ input: owner.stdout });
    const text = await Promise.race([
      once(lines, 'line').then(([l]) => l),
      once(owner, 'exit').then(([c]) => {
        throw Error(`Owner exited ${c}`);
      }),
    ]);
    const ids = JSON.parse(text);
    const base = os.tmpdir(),
      profiles = [];
    for (const e of await fs.readdir(base, { withFileTypes: true })) {
      if (!e.isDirectory() || !/^lyric-mv-cdp-[a-z0-9]+$/i.test(e.name)) continue;
      const d = path.join(base, e.name);
      if (
        (await fs.readFile(path.join(d, '.versecut-owner'), 'utf8').catch(() => null)) === String(owner.pid)
      )
        profiles.push(d);
    }
    assert.equal(profiles.length, 1);
    const ended = once(owner, 'exit');
    owner.kill('SIGKILL');
    await ended;
    const alive = (p) => {
      try {
        process.kill(p, 0);
        return true;
      } catch (e) {
        return e.code !== 'ESRCH';
      }
    };
    for (let i = 0; i < 100 && (Object.values(ids).some(alive) || !(await missing(profiles[0]))); i++)
      await delay(100);
    assert.equal(alive(ids.browser), false);
    assert.equal(alive(ids.ff), false);
    assert.equal(await missing(profiles[0]), true);
  },
);

test('loopback CDP assembles fragmented logs, keeps the five most recent, echoes Close, rejects orphan continuations', async () => {
  const server = http.createServer();
  let upgraded;
  server.on('upgrade', (req, socket) => {
    const accept = createHash('sha1')
      .update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
      .digest('base64');
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    upgraded = socket;
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `ws://127.0.0.1:${server.address().port}/devtools/test`;
  const frame = (op, b) => Buffer.concat([Buffer.from([op, b.length]), b]);
  try {
    const c = await connectCdp(url);
    for (let i = 0; i < 7; i++) {
      const text = Buffer.from(
        JSON.stringify({ method: 'Log.entryAdded', params: { entry: { text: 'line' + i } } }),
      );
      upgraded.write(Buffer.concat([frame(1, text.subarray(0, 12)), frame(128, text.subarray(12))]));
    }
    const ack = once(upgraded, 'data');
    upgraded.write(frame(136, Buffer.alloc(0)));
    const [packet] = await ack;
    assert.equal(packet[0], 136);
    assert.ok(packet[1] & 128);
    assert.deepEqual(c.diagnostics, ['line2', 'line3', 'line4', 'line5', 'line6']);
    upgraded.end();
    const broken = await connectCdp(url),
      pending = broken.send('Page.enable', {}, 3000);
    upgraded.write(frame(128, Buffer.from('{}')));
    await assert.rejects(pending, /fragment sequence/);
    upgraded.destroy();
  } finally {
    upgraded?.destroy();
    await new Promise((r) => server.close(r));
  }
});

test('findTool resolves ffmpeg across worker threads even when Windows PATH uses mixed-case Path', async () => {
  const expected = findTool('ffmpeg');
  const mediaUrl = new URL('../../skills/versecut/core/utils/media.mjs', import.meta.url).href;
  // Use CJS require + dynamic import() inside eval Worker so Node 18/20/24 all parse identically.
  const code = `const { parentPort } = require('node:worker_threads'); import(${JSON.stringify(mediaUrl)}).then(({ findTool }) => parentPort.postMessage(findTool('ffmpeg')));`;
  const env = { ...process.env };
  if (process.platform === 'win32') {
    const pathVal = Object.entries(env)
      .filter(([k, v]) => k.toLowerCase() === 'path' && v)
      .map(([, v]) => v)
      .join(path.delimiter);
    for (const k of Object.keys(env)) if (k.toLowerCase() === 'path') delete env[k];
    env.Path = pathVal;
  }
  const w = new Worker(code, { eval: true, env });
  const msgP = once(w, 'message');
  const exitP = once(w, 'exit');
  const [[found], [exitCode]] = await Promise.all([msgP, exitP]);
  assert.equal(exitCode, 0);
  assert.equal(found, expected);
});
