// npm run verify:showcase -- [--full] [OUTPUT_DIRECTORY]
// Quick excerpts live under smoke/. Only --full publishes the two 46 s masters and the alias.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execute } from '../../skills/versecut/core/cli.mjs';
import { loadProject } from '../../skills/versecut/core/render/project.mjs';
import { importLyrics } from '../../skills/versecut/core/audio/lyrics-parser.mjs';
import { STYLE_IDS } from '../../skills/versecut/core/schema/validate-storyboard.mjs';
import { assert709, ffmpeg, probe } from '../../skills/versecut/core/utils/media.mjs';
import {
  contains,
  readJsonSafe,
  safeError,
  shaFile,
  withTempOutput,
  writeJson,
} from '../../skills/versecut/core/utils/io.mjs';
import { checkStyleFrames, styleWitnesses } from './showcase-pixels.mjs';

import { sourceStamp } from './acceptance-inputs.mjs';
import { publishReceipt } from './release-receipt.mjs';

const skill = fileURLToPath(new URL('../../skills/versecut/', import.meta.url));
const project = path.join(skill, 'showcase', 'rainy-window-song'),
  hash = 'efdd1d377c76b6a91719ec9c141d15919cfa5a57a55987244a39e3b2442c6f08';
const args = process.argv.slice(2),
  full = args.includes('--full'),
  dirs = args.filter((a) => a !== '--full');
assert.ok(
  dirs.length <= 1 && !dirs[0]?.startsWith('-'),
  'Usage: verify:showcase -- [--full] [OUTPUT_DIRECTORY]',
);
const dest = path.resolve(dirs[0] ?? fileURLToPath(new URL('../../work/v3-showcase-out/', import.meta.url)));
assert.ok(
  !contains(skill, dest) && !contains(dest, skill),
  'Write acceptance evidence outside the distributed skill',
);
const out = full ? dest : path.join(dest, 'smoke'),
  beats = path.join(out, 'measured-beat-events.v3.json');
const manifest = path.join(out, 'versecut-showcase-acceptance.json');
const editions = [
  { label: '16x9', board: 'storyboard.v3.json', smoke: [4.5, 7.5], dimensions: [1920, 1080] },
  { label: '9x16', board: 'storyboard.portrait.v3.json', smoke: [19.5, 22.5], dimensions: [1080, 1920] },
];
const stamp = await sourceStamp();
const summary = {
  passed: false,
  sourceStamp: stamp,
  edition: '5.0',
  mode: full ? 'full' : 'smoke',
  movies: [],
};

async function checkMovie(e, lrc) {
  const storyboardPath = path.join(project, e.board),
    p = await loadProject({ projectRoot: project, storyboardPath, beatsPath: beats });
  const s = p.board,
    projectArgs = ['--project', project, '--storyboard', storyboardPath, '--beats', beats];
  assert.equal(s.audio.sha256, hash);
  assert.equal(s.audio.durationSec, 46);
  assert.equal(s.audio.sourceOffsetSec, 0);
  assert.deepEqual(s.range, { startSec: 0, endSec: 46 });
  assert.equal(s.fps, 30);
  assert.deepEqual(
    s.lyrics.flatMap((l) => l.words.map((w) => [w.text, w.startSec])),
    lrc,
    'Authored lyrics no longer match the sung LRC onsets',
  );
  assert.ok(s.lyrics.every((l) => !l.allowSceneSplit));
  assert.equal(s.shots.length, 11);
  assert.deepEqual(new Set(s.shots.map((sh) => sh.styleId)), new Set(STYLE_IDS));
  assert.equal(s.shots[0].styleId, s.style.styleId);
  assert.equal(new Set(s.shots.slice(0, -1).map((sh) => sh.transitionOut.type)).size, 10);
  assert.ok(
    s.shots.slice(0, -1).every((sh) => sh.transitionOut.type !== 'cut' && sh.transitionOut.durSec > 0),
  );
  const video = full
    ? e.label === '16x9'
      ? 'versecut-showcase-16x9.mp4'
      : 'versecut-demo-9x16.mp4'
    : `excerpt-${e.label}.mp4`;
  const file = path.join(out, video),
    clip = full ? [0, 46] : e.smoke,
    duration = clip[1] - clip[0],
    frames = Math.round(duration * p.fps);
  const validated = await execute(['validate', ...projectArgs]);
  assert.ok(validated.passed);
  console.error(
    `${e.label}: rendering ${frames} frames; verifying the encoded picture and AAC against the source`,
  );
  const prior = await readJsonSafe(file + '.json').catch(() => null);
  const render = await execute([
    'render',
    ...projectArgs,
    ...(full ? [] : ['--clip', clip.join(':')]),
    '--short-side',
    '1080',
    '--workers',
    '3',
    '--cache-dir',
    path.join(out, 'render-cache'),
    '--out',
    file,
  ]);
  const m = await probe(file);
  assert709(m.video, frames);
  assert.deepEqual(
    [
      m.video.width,
      m.video.height,
      m.video.codec_name,
      m.audio?.codec_name,
      +m.audio.sample_rate,
      m.audio.channels,
    ],
    [...e.dimensions, 'h264', 'aac', 48000, 2],
  );
  assert.equal(m.video.avg_frame_rate, '30/1');
  assert.ok(Math.abs(m.durationSec - duration) < 1 / p.fps);
  assert.equal(render.sound.offset.status, 'measured');
  assert.ok(Math.abs(render.sound.offset.offsetSec) <= 1 / p.fps);
  assert.ok(Math.abs(render.sound.deltaLu) <= 1);
  assert.equal(await shaFile(file), render.videoSha256);
  const gates = `versecut-gates-${e.label}.json`;
  const { passed, checks } = await execute([
    'lint',
    ...projectArgs,
    '--video',
    file,
    ...(full ? ['--every', String(1 / p.fps)] : []),
    '--out',
    path.join(out, gates),
  ]);
  assert.deepEqual(Object.keys(checks).sort(), ['camera', 'layout', 'rhythm', 'sync']);
  assert.ok(passed, `Failed ${e.label} gates: ${JSON.stringify(checks).slice(0, 2800)}`);
  assert.ok(
    checks.sync.warnings.every(
      (w) => w.includes('creative notes') || w.startsWith('Dense strong-beat coverage'),
    ),
    'Unexpected audio warning',
  );
  assert.equal(checks.rhythm.frames, frames);
  assert.equal(checks.camera.stats.punches, 1);
  for (const aspect of ['16:9', '9:16']) {
    assert.ok(checks.layout.stats[aspect].frames >= 87);
    if (full)
      assert.equal(
        checks.layout.stats[aspect].frames,
        frames,
        'Each native presentation time must be audited',
      );
    assert.deepEqual(new Set(checks.layout.stats[aspect].styles), new Set(STYLE_IDS));
  }
  const gateReport = { video, videoSha256: render.videoSha256, passed, checks };
  await writeJson(path.join(out, gates), gateReport);
  await writeJson(path.join(out, `gates-${e.label}.json`), gateReport);
  const witnesses = full ? await checkStyleFrames(p, file) : [];
  let alias;
  if (full && e.label === '16x9') {
    alias = 'versecut-demo-16x9.mp4';
    const target = path.join(out, alias);
    await withTempOutput(target, (tmp) => fs.copyFile(file, tmp));
    assert.equal(await shaFile(target), render.videoSha256);
    await writeJson(target + '.json', { ...render, file: alias });
  }
  const workerEvidence =
    render.workersUsed ||
    (prior?.cacheKey === render.cacheKey && prior.videoSha256 === render.videoSha256 ? prior.workersUsed : 0);
  return {
    video,
    ...(alias ? { alias } : {}),
    render: {
      engine: 'cdp',
      cacheKey: render.cacheKey,
      chunks: render.chunks,
      workersObserved: workerEvidence || null,
      chunksRenderedThisRun: render.renderedChunks,
      chunksReusedThisRun: render.resumedChunks,
    },
    storyboard: e.board,
    aspect: s.aspect,
    clip,
    duration,
    dimensions: e.dimensions,
    frames,
    fps: p.fps,
    sha256: render.videoSha256,
    audioSha256: hash,
    validated,
    deltaLu: render.sound.deltaLu,
    offset: render.sound.offset,
    frameTiming: render.frameTiming,
    color: render.color,
    gates,
    checks,
    witnesses,
  };
}

async function nativeHashes(file, vf) {
  const hashFrames = (mode) =>
    ffmpeg([
      '-loglevel',
      'error',
      '-i',
      file,
      '-map',
      '0:v:0',
      '-an',
      ...(vf ? ['-vf', vf] : []),
      ...mode,
      '-pix_fmt',
      'rgb24',
      '-threads',
      '1',
      '-f',
      'framehash',
      '-hash',
      'sha256',
      'pipe:1',
    ]);
  const { stdout } = await hashFrames(['-fps_mode', 'passthrough']).catch((err) => {
    if (!/Unrecognized option 'fps_mode'|Option fps_mode not found/i.test(err.message)) throw err;
    return hashFrames(['-vsync', '0']);
  });
  return stdout
    .toString('utf8')
    .split(/\r?\n/)
    .filter((s) => /^\d+,/.test(s))
    .map((s) => s.split(',').at(-1).trim());
}
async function checkReview(movie) {
  const video = path.join(out, movie.video),
    dir = path.join(out, 'review-16x9');
  const shots = styleWitnesses(await readJsonSafe(path.join(project, editions[0].board)));
  const samples = full ? shots : [{ frame: 12 }, { frame: 45 }, { frame: 72 }];
  const review = await execute([
    'review',
    '--video',
    video,
    '--out-dir',
    dir,
    '--every',
    '2',
    '--around',
    samples.map((r) => r.frame / 30).join(','),
  ]);
  assert.ok(review.audio && review.bytes <= 7_000_000 && review.contactSheets.length);
  const proxy = await probe(path.join(dir, review.proxy));
  assert.equal(proxy.video.height, 720);
  assert.equal(proxy.audio?.codec_name, 'aac');
  assert.ok(Math.abs(proxy.durationSec - movie.duration) < 1 / 30);
  assert.deepEqual(
    review.evidence.map((e) => e.frame),
    samples.map((s) => s.frame),
  );
  const native = await nativeHashes(video, 'select=' + samples.map((r) => `eq(n\\,${r.frame})`).join('+'));
  assert.equal(native.length, samples.length);
  for (const [i, e] of review.evidence.entries()) {
    const file = path.join(dir, e.file),
      png = await fs.readFile(file);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1920, 1080]);
    assert.deepEqual(await nativeHashes(file), [native[i]], `Wrong native pixels: ${e.file}`);
    Object.assign(e, samples[i], { rgb24Sha256: native[i], pngSha256: await shaFile(file) });
  }
  for (const sheet of review.contactSheets) sheet.sha256 = await shaFile(path.join(dir, sheet.file));
  const result = {
    ...review,
    proxySha256: await shaFile(path.join(dir, review.proxy)),
    directory: 'review-16x9',
    source: movie.video,
    sourceSha256: movie.sha256,
    nativePixelsVerified: true,
  };
  const escape = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const cards = result.evidence
    .map(
      (e) =>
        `<figure><a href="${escape(e.file)}"><img src="${escape(e.file)}" loading="lazy" alt="${escape(e.transition || e.styleId || 'Frame')}"></a><figcaption><b>${escape(e.transition ? '转场 · ' + e.transition : e.styleId || '镜头')}</b><br>${escape(e.shot || '')} · ${e.tSec.toFixed(3)} s · f${e.frame}</figcaption></figure>`,
    )
    .join('');
  await fs.writeFile(
    path.join(dir, 'index.html'),
    `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>雨后窗台 · 逐帧审片</title><style>*{box-sizing:border-box}body{max-width:1200px;margin:auto;padding:24px;background:#191917;color:#f6f1e8;font:16px/1.5 system-ui}video{width:min(100%,800px)}main{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))}figure{margin:0}img{width:100%;display:block}figcaption{padding:6px 0 12px;color:#d9d2c5}a{color:#f1c680}</style><h1>雨后窗台 · 逐帧审片</h1><video controls preload="metadata" src="${escape(review.proxy)}"></video><p>${movie.duration} s · 720p 有声代理。点击证据图查看原尺寸解码帧。</p><p>${review.contactSheets.map((c, i) => `<a href="${escape(c.file)}">接触表 ${i + 1}</a>`).join(' · ')} · <a href="review.v3.json">帧号与像素校验</a></p><main>${cards}</main></html>`,
    'utf8',
  );
  result.index = 'index.html';
  await writeJson(path.join(dir, 'review.v3.json'), result);
  return result;
}

await writeJson(manifest, summary);
if (full)
  await writeJson(path.join(out, 'versecut-release-acceptance.json'), {
    passed: false,
    sourceStamp: stamp,
    status: 'rebuilding',
  });
try {
  const lrc = await importLyrics(path.join(project, 'lyrics.lrc'), { durationSec: 46 });
  const onsets = lrc.lyrics.flatMap((l) => l.words.map((w) => [w.text, w.startSec]));
  const a = await execute(['analyze', '--project', project, '--out', beats]),
    measured = await readJsonSafe(beats);
  assert.equal(a.audioSha256, hash);
  assert.equal(a.clipDurationSec, 46);
  assert.deepEqual(
    measured,
    await readJsonSafe(path.join(project, 'beat-events.v3.json')),
    'Bundled DSP evidence is stale',
  );
  summary.analysis = { ...a, dropHits: measured.observed.dropHits, wordOnsetsVerified: onsets.length };
  for (const e of editions) {
    summary.movies.push(await checkMovie(e, onsets));
    await writeJson(manifest, summary);
  }
  summary.review = await checkReview(summary.movies[0]);
  if (full) {
    const dir = path.join(out, 'gallery-v5'),
      g = await execute(['gallery', '--project', project, '--out-dir', dir, '--frame', '115']);
    assert.deepEqual(
      g.items.map((i) => i.styleId),
      STYLE_IDS,
    );
    const hashes = await Promise.all(g.items.map((i) => shaFile(path.join(dir, i.full))));
    assert.equal(new Set(hashes).size, 11);
    const wall = await fs.readFile(path.join(dir, g.wall));
    assert.deepEqual([wall.readUInt32BE(16), wall.readUInt32BE(20)], [1452, 1088]);
    const squares = await Promise.all(g.items.map((i) => shaFile(path.join(dir, i.square))));
    summary.gallery = {
      directory: 'gallery-v5',
      index: g.index,
      wall: g.wall,
      wallSha256: await shaFile(path.join(dir, g.wall)),
      items: g.items.map((item, i) => ({ ...item, sha256: hashes[i], squareSha256: squares[i] })),
    };
  }
  assert.equal(await sourceStamp(), stamp, 'The stage/boards changed during verification; rerun');
  summary.passed = true;
  console.log(
    `${summary.mode}: movies, gates and native review evidence passed (${path.basename(manifest)}).`,
  );
} catch (err) {
  summary.error = safeError(err);
  if (full)
    await writeJson(path.join(out, 'versecut-release-acceptance.json'), {
      passed: false,
      sourceStamp: stamp,
      error: summary.error,
      mediaReceipt: path.basename(manifest),
    });
  throw err;
} finally {
  await writeJson(manifest, summary);
}

// A clean checkout can verify the movies without a Windows matrix or an optional npm host.
// Never label that media-only run a release sign-off, nor retain a stale green release receipt.
if (full) {
  try {
    await publishReceipt(out);
  } catch (err) {
    const receipt = {
      passed: false,
      mediaPassed: summary.passed,
      sourceStamp: stamp,
      mediaReceipt: path.basename(manifest),
      pending:
        'Re-run the Windows matrix, optional Remotion check and release-receipt.mjs for this checkout.',
      detail: safeError(err),
    };
    await writeJson(path.join(out, 'versecut-release-acceptance.json'), receipt);
    console.error(receipt.pending, receipt.detail);
  }
}
