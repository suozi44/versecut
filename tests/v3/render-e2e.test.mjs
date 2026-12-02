import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { makeFixture, cli, skill, emptyBeats, stageHtml } from './fixture.mjs';
import { loadProject, startStageServer, stageOptions } from '../../skills/versecut/core/render/project.mjs';
import { renderVideo, renderStills } from '../../skills/versecut/core/render/chunk-renderer.mjs';
import { checkStyleFrames } from './showcase-pixels.mjs';
import { openStageBrowser } from '../../skills/versecut/core/render/browser.mjs';
import { buildGallery } from '../../skills/versecut/core/render/gallery-builder.mjs';
import { runLayoutLint, lintLayoutAudit } from '../../skills/versecut/core/gates/layout-lint.mjs';
import { lintRhythm } from '../../skills/versecut/core/gates/rhythm-lint.mjs';
import { prepareReview } from '../../skills/versecut/core/gates/review-prep.mjs';
import { renderRemotion } from '../../skills/versecut/core/render/remotion.mjs';
import { muxVerified } from '../../skills/versecut/core/audio/loudness-offset.mjs';
import { ffmpeg, probe, run, assert709 } from '../../skills/versecut/core/utils/media.mjs';
import { shaFile, readJsonSafe, privateString, writeJson } from '../../skills/versecut/core/utils/io.mjs';

const png = (b, w, h) => {
  assert.equal(b.toString('ascii', 1, 4), 'PNG');
  assert.equal(b.readUInt32BE(16), w);
  assert.equal(b.readUInt32BE(20), h);
};
test('real Edge/Chromium → 2 workers → native 1080p + AAC → both-aspect DOM, rhythm, review; journal resumes only intact chunks', async (t) => {
  const p = await makeFixture();
  t.after(p.cleanup);
  const movie = path.join(p.parent, '终版 MV.mp4'),
    opts = { ...p, out: movie, workers: 2, chunkFrames: 8 },
    stills = path.join(p.parent, 'stills');
  const data = await loadProject(p),
    server = await startStageServer(data);
  try {
    const stage = await openStageBrowser({ url: server.url(), aspect: '16:9', fps: p.board.fps });
    try {
      await stage.seek(9);
      const one = await stage.still();
      await stage.seek(2);
      await stage.seek(9);
      assert.deepEqual(one, await stage.still());
      png(one, 1920, 1080);
      assert.equal((await stage.layout()).frame, 9);
      await stage.evaluate("document.querySelector('#prop').style.width='100%'");
      assert.equal((await stage.layout()).lyrics.length, 1);
      assert.equal(lintLayoutAudit(await stage.layout(), '16:9').passed, true);
      await stage.evaluate(
        "const l=document.querySelector('#lyric').getBoundingClientRect(),h=document.querySelector('#hero');h.style.left=l.x+'px';h.style.top=l.y+'px'",
      );
      assert.match(lintLayoutAudit(await stage.layout(), '16:9').errors.join(), /hero/);
    } finally {
      await stage.close();
    }
    const range = await fetch(
      server.base + '/project/' + p.board.audio.path.split('/').map(encodeURIComponent).join('/'),
      { headers: { Range: 'bytes=0-3' } },
    );
    assert.equal(range.status, 206);
    assert.equal(await range.text(), 'RIFF');
    assert.equal((await fetch(server.base + '/project/undeclared.txt')).status, 404);
  } finally {
    await server.close();
  }
  const layout = await runLayoutLint(p);
  assert.equal(layout.passed, true, JSON.stringify(layout));
  assert.ok(Object.values(layout.stats).every((s) => s.withLyrics > 0));
  const still = await renderStills({ ...p, frames: [0, 9], outDir: stills, aspect: '9:16' });
  png(await fs.readFile(path.join(stills, still.frames[1])), 1080, 1920);
  const first = await renderVideo(opts);
  assert.equal(first.frames, 24);
  assert.ok(first.frameTiming.maxErrorMs < 0.01);
  assert.equal(first.workersUsed, 2);
  assert.equal(first.renderedChunks, 3);
  assert.equal(first.sound.offset.status, 'measured');
  assert.ok(Math.abs(first.sound.offset.offsetSec) <= 0.001);
  assert.ok(Math.abs(first.sound.deltaLu) <= 1);
  assert.equal(first.sourceOffsetSec, 0.65);
  const native = await probe(movie);
  assert709(native.video, 24);
  assert.equal(native.video.width, 1920);
  assert.equal(native.audio.codec_name, 'aac');
  const cp = path.join(p.projectRoot, '.mv-cache', first.cacheKey);
  const journals = async () =>
    (await fs.readFile(path.join(cp, 'events.ndjson'), 'utf8'))
      .trim()
      .split('\n')
      .map((s) => JSON.parse(s));
  assert.equal((await journals()).filter((r) => r.event === 'chunk').length, 3);
  await fs.appendFile(path.join(cp, 'events.ndjson'), '{incomplete');
  const second = await renderVideo(opts);
  assert.equal(second.resumedChunks, 3);
  assert.equal(second.workersUsed, 0);
  await fs.appendFile(path.join(cp, 'part-00001.mp4'), 'bitrot');
  const recovered = await renderVideo(opts);
  assert.equal(recovered.resumedChunks, 2);
  assert.equal(recovered.renderedChunks, 1);
  assert.equal((await journals()).filter((r) => r.event === 'chunk').length, 4);
  const clip = await renderVideo({
    ...opts,
    clip: '0.5:1.5',
    out: path.join(p.parent, 'preview.mp4'),
    foley: true,
  });
  assert.deepEqual([clip.width, clip.height, clip.frames, clip.sourceOffsetSec], [960, 540, 12, 1.15]);
  assert.equal(clip.sound.offset.status, 'measured');
  assert.equal(clip.foley.mode, 'organic');
  assert.equal(clip.foley.placements.length, 1);
  const clipVideo = path.join(p.parent, 'preview.mp4');
  const clipLint = await run(process.execPath, [
    cli,
    'lint',
    '--only',
    'sync',
    '--project',
    p.projectRoot,
    '--video',
    clipVideo,
    '--json',
  ]);
  assert.equal(JSON.parse(clipLint.stdout).checks.sync.stats.measuredOffsetSec, 0);
  const pictureOnly = path.join(p.parent, 'picture.mp4');
  const silent = await renderVideo({ ...opts, out: pictureOnly, pictureOnly: true });
  assert.equal(silent.sound, null);
  assert.ok(!(await probe(pictureOnly)).audio);
  assert.equal(silent.resumedChunks, 3);
  const recut = await run(process.execPath, [
    cli,
    'mix',
    '--project',
    p.projectRoot,
    '--video',
    pictureOnly,
    '--audio',
    p.audio,
    '--out',
    path.join(p.parent, 'remux.mp4'),
    '--json',
  ]);
  assert.equal(JSON.parse(recut.stdout).sound.offset.status, 'measured');
  const late = path.join(p.parent, '80ms.wav');
  await ffmpeg([
    '-loglevel',
    'error',
    '-ss',
    '0.65',
    '-t',
    '2',
    '-i',
    p.audio,
    '-af',
    'adelay=80:all=1',
    '-c:a',
    'pcm_f32le',
    late,
  ]);
  const fixed = await muxVerified({
    video: movie,
    audio: late,
    out: path.join(p.parent, 'compensated.mp4'),
    duration: 2,
    reference: p.audio,
    referenceStart: 0.65,
    fps: 12,
  });
  assert.ok(Math.abs(fixed.initialOffset.offsetSec - 0.08) < 0.002);
  assert.ok(Math.abs(fixed.offset.offsetSec) <= 0.002);
  assert.ok(fixed.correctionSec > 0.075);
  const live = await lintRhythm(movie);
  assert.equal(live.passed, true, JSON.stringify(live));
  const { stdout } = await run(process.execPath, [
    cli,
    'lint',
    '--project',
    p.projectRoot,
    '--skill-root',
    p.skillRoot,
    '--video',
    movie,
    '--json',
  ]);
  const all = JSON.parse(stdout);
  assert.equal(all.passed, true, JSON.stringify(all));
  assert.deepEqual(Object.keys(all.checks), ['camera', 'sync', 'layout', 'rhythm']);
  const cue = path.join(p.parent, '审片.srt');
  await fs.writeFile(cue, '1\n00:00:00,200 --> 00:00:00,820\nAh\n');
  const dest = path.join(p.parent, 'native review');
  const review = await prepareReview({
    video: movie,
    outDir: dest,
    every: 1,
    srt: cue,
    around: ['00:01.000'],
  });
  assert.ok(review.bytes <= 7_000_000);
  assert.equal(review.nativeAtLeast1080, true);
  const proxy = await probe(path.join(dest, review.proxy));
  assert.equal(proxy.video.height, 720);
  assert.ok(proxy.audio);
  png(await fs.readFile(path.join(dest, review.evidence[0].file)), 1920, 1080);
  assert.ok(review.contactSheets[0].frames.length >= 5);
  assert.ok(!privateString(await fs.readFile(path.join(dest, 'review.v3.json'), 'utf8')));
  t.diagnostic(
    JSON.stringify({
      movie: [first.width, first.height, first.frames],
      workers: first.workersUsed,
      resume: [second.resumedChunks, recovered.renderedChunks],
      nativeTags: [native.video.color_space, native.video.color_transfer, native.video.color_primaries],
      audio: sourceSummary(first),
      injected80ms: [fixed.initialOffset.offsetSec, fixed.offset.offsetSec],
      layout: layout.stats,
      proxyBytes: review.bytes,
      evidence: [review.sourceWidth, review.sourceHeight],
      clip540: clip.frames,
    }),
  );
});
function sourceSummary(r) {
  return {
    sourceOffsetSec: r.sourceOffsetSec,
    deltaLu: r.sound.deltaLu,
    offsetSec: r.sound.offset.offsetSec,
    correlation: r.sound.offset.correlation,
  };
}
test('real frame-difference gate catches a >1.5s freeze and black video; review refuses silent proxy', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mv freeze '));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const video = path.join(dir, 'black.mp4');
  await ffmpeg([
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'color=c=black:s=160x90:r=12',
    '-t',
    '2',
    '-c:v',
    'libx264',
    '-threads',
    '1',
    video,
  ]);
  const r = await lintRhythm(video);
  assert.equal(r.passed, false);
  assert.deepEqual(new Set(r.issues.map((x) => x.kind)), new Set(['still', 'unexpected-black']));
  await assert.rejects(prepareReview({ video, outDir: dir }), /audio|audible/);
});
test('native-rate black detection catches one frame at 30fps; silent AAC stream is not audible evidence', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mv single frame '));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const video = path.join(dir, 'slate.mp4');
  await ffmpeg([
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'color=c=white:s=160x90:r=30',
    '-f',
    'lavfi',
    '-i',
    'anullsrc=r=48000:cl=mono',
    '-t',
    '1',
    '-vf',
    "drawbox=w=iw:h=ih:c=black:t=fill:enable='eq(n,11)'",
    '-c:v',
    'libx264',
    '-threads',
    '1',
    '-c:a',
    'aac',
    video,
  ]);
  const r = await lintRhythm(video);
  assert.equal(r.frames, 30);
  assert.ok(r.issues.some((i) => i.kind === 'unexpected-black' && Math.abs(i.startSec - 11 / 30) < 1e-5));
  await assert.rejects(prepareReview({ video, outDir: dir }), /audible/);
});
test('production gallery switches all eleven styles and tiles the unpaired last edition', async (t) => {
  const p = await makeFixture({ stage: false });
  t.after(p.cleanup);
  const outDir = path.join(p.parent, '画廊');
  const g = await buildGallery({ ...p, outDir, frame: 5 });
  assert.equal(g.items.length, 11);
  const hashes = new Set();
  for (const i of g.items) {
    hashes.add(await shaFile(path.join(outDir, i.full)));
    png(await fs.readFile(path.join(outDir, i.square)), 360, 360);
  }
  assert.equal(hashes.size, 11);
  assert.equal((await readJsonSafe(path.join(outDir, 'gallery.v3.json'))).items.length, 11);
  const html = await fs.readFile(path.join(outDir, g.index), 'utf8');
  assert.equal((html.match(/<figure class="card"/g) || []).length, 11);
  assert.match(html, /Shadow Puppet Theater/);
  png(await fs.readFile(path.join(outDir, g.wall)), 1452, 1088);
  const rgb = async (name, vf) =>
    (
      await ffmpeg([
        '-loglevel',
        'error',
        '-i',
        path.join(outDir, name),
        ...(vf ? ['-vf', vf] : []),
        '-pix_fmt',
        'rgb24',
        '-threads',
        '1',
        '-f',
        'rawvideo',
        'pipe:1',
      ])
    ).stdout;
  assert.deepEqual(await rgb(g.wall, 'crop=360:360:728:728'), await rgb('square-10.png'));
  assert.ok((await rgb(g.wall, 'crop=360:360:1092:728')).every((pixel) => pixel === 0));
});
test('production multi-worker MP4 contains both per-shot packs and the physical transition, not just moving endpoints', async (t) => {
  const p = await makeFixture({ stage: false });
  t.after(p.cleanup);
  // A different default also exercises the first-frame metadata invariant on every worker.
  p.board.style.styleId = 'ink-vermilion';
  Object.assign(p.board.shots[0], {
    styleId: 'pixel-cinema',
    transitionOut: { type: 'shadow-curtain', durSec: 0.5, align: 'start' },
  });
  p.board.shots[1].styleId = 'shadow-puppet';
  await writeJson(path.join(p.projectRoot, 'storyboard.v3.json'), p.board);
  const movie = path.join(p.parent, 'cross-style.mp4');
  const r = await renderVideo({
    ...p,
    out: movie,
    workers: 2,
    chunkFrames: 4,
    shortSide: 270,
    verifyFrames: true,
  });
  assert.equal(r.workersUsed, 2);
  const project = await loadProject(p),
    server = await startStageServer(project);
  try {
    const stage = await openStageBrowser(stageOptions(project, server, { styleId: 'starlight-noir' }));
    try {
      await stage.seek(18);
      assert.equal(stage.meta.styleId, 'starlight-noir');
      await stage.setStyle('ink-vermilion'); // Even the board default is lockable via the gallery API.
      await stage.seek(2);
      assert.equal(stage.meta.styleId, 'ink-vermilion');
      await stage.setStyle(null);
      await stage.seek(18);
      assert.equal(stage.meta.styleId, 'shadow-puppet');
      await stage.seek(2);
      assert.equal(stage.meta.styleId, 'pixel-cinema');
      assert.equal(stage.meta.styleName, await stage.evaluate('window.__MV_API__.getMeta().styleName'));
    } finally {
      await stage.close();
    }
  } finally {
    await server.close();
  }
  const refs = await checkStyleFrames(project, movie);
  assert.deepEqual(
    refs.map((f) => [f.styleId, f.transition]),
    [
      ['pixel-cinema', undefined],
      ['shadow-puppet', 'shadow-curtain'],
      ['shadow-puppet', undefined],
    ],
  );
  const dir = path.join(p.parent, 'editable-mixed');
  await renderRemotion({ ...p, exportOnly: true, outDir: dir });
  const props = await readJsonSafe(path.join(dir, 'composition.json'));
  assert.equal(props.styleId, null);
  assert.deepEqual(props.storyboard.shots, p.board.shots);
});
test('editable Remotion export uses shared JSX/stage and a source-offset-trimmed song without npm at core runtime', async (t) => {
  const p = await makeFixture();
  t.after(p.cleanup);
  // Contract fixture; real optional packages have their own explicit integration entrypoint.
  await fs.mkdir(path.join(p.skillRoot, 'styles'));
  await fs.writeFile(
    path.join(p.skillRoot, 'runtime', 'remotion-bridge.jsx'),
    "export const REMOTION_COMPOSITION_ID='VersecutMv'; export function MvComposition(){return null;}",
  );
  const dest = path.join(p.parent, 'editable');
  const r = await renderRemotion({ ...p, exportOnly: true, outDir: dest });
  assert.equal(r.editable, true);
  assert.equal(r.compositionId, 'VersecutMv');
  assert.equal(
    (await readJsonSafe(path.join(dest, 'package.json'))).scripts.render,
    `remotion render entry.jsx ${r.compositionId} master.mp4`,
  );
  assert.ok((await fs.readFile(path.join(dest, 'entry.jsx'), 'utf8')).includes('MvComposition'));
  assert.equal((await probe(path.join(dest, r.audio))).durationSec, 2);
  assert.equal(
    (await readJsonSafe(path.join(dest, 'composition.json'))).storyboard.audio.sourceOffsetSec,
    0.65,
  );
  await assert.rejects(renderRemotion({ ...p, exportOnly: true, outDir: dest }), /empty/);
});

test('shared ink, bloom and woodblock masks give identical pixels on repeated and out-of-order draws', async (t) => {
  const p = await makeFixture({ stage: false });
  t.after(p.cleanup);
  const project = await loadProject(p),
    server = await startStageServer(project);
  try {
    const stage = await openStageBrowser(stageOptions(project, server));
    try {
      const result = await stage.evaluate(`(async () => {
        const { renderCrossStyleTransition: draw } = await import('/skill/runtime/transitions.mjs');
        const width = 320, height = 180;
        const canvas = () => Object.assign(document.createElement('canvas'), { width, height });
        const prev = canvas(), fg = prev.getContext('2d'), ctx = canvas().getContext('2d', {willReadFrequently:true});
        fg.fillStyle = '#e2ac48'; fg.fillRect(0,0,width,height); fg.fillStyle='#531d2a'; fg.fillRect(30,35,70,110);
        const paint = async (type, outgoingWeight = 0.5) => {
          draw(ctx, prev, { width, height, outgoingWeight, type, seed: 714 });
          const bytes = ctx.getImageData(0,0,width,height).data;
          return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].join(',');
        };
        const types = [
          'pixel-mosaic','paper-tear','ink-sweep','shadow-curtain','popup-fold',
          'riso-roller','watercolor-bloom','iris-wipe','baren-wipe','light-leak','snow-gust',
        ], result = [];
        for (const [i, type] of types.entries()) {
          const first = await paint(type), repeated = await paint(type);
          await paint(types[(i+1)%types.length], 0.22);
          result.push([type,first,repeated,await paint(type)]);
        }
        return result;
      })()`);
      for (const [type, first, repeated, randomSeek] of result) {
        assert.equal(repeated, first, `${type} leaked canvas state across identical frames`);
        assert.equal(randomSeek, first, `${type} changed with the preceding worker/seek history`);
      }
    } finally {
      await stage.close();
    }
  } finally {
    await server.close();
  }
});

test('decoded frame-number watermark survives a dynamic two-worker queue for 300 frames; worker exception aborts remaining chunks', async (t) => {
  const p = await makeFixture();
  t.after(p.cleanup);
  await ffmpeg([
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'anullsrc=r=16000:cl=mono',
    '-t',
    '12.5',
    p.audio,
  ]);
  const b = p.board;
  b.fps = 24;
  b.audio.durationSec = 12.5;
  b.audio.sourceOffsetSec = 0;
  b.audio.sha256 = await shaFile(p.audio);
  b.range.endSec = b.range.startSec + 12.5;
  b.shots.at(-1).endSec = b.range.endSec;
  await writeJson(path.join(p.projectRoot, 'storyboard.v3.json'), b);
  await writeJson(path.join(p.projectRoot, 'beat-events.v3.json'), emptyBeats(b));
  const fixture = path.join(p.skillRoot, 'runtime', 'preview.html');
  const html = stageHtml
    .replace(
      '<div id="hero">',
      '<canvas id="code" width="9" height="1" style="position:absolute;inset:0;width:100%;height:100%;z-index:99;image-rendering:pixelated"></canvas><div id="hero">',
    )
    .replace(
      'const seek=f=>{frame=f;',
      `const seek=f=>{frame=f;const ctx=document.querySelector('#code').getContext('2d');for(let k=0;k<9;k++){ctx.fillStyle=(f>>k)&1?'white':'black';ctx.fillRect(k,0,1,1);}`,
    );
  await fs.writeFile(fixture, html);
  const out = path.join(p.parent, 'coded.mp4'),
    opts = { ...p, out, pictureOnly: true, shortSide: 90, chunkFrames: 30, workers: 2 };
  const r = await renderVideo(opts);
  assert.equal(r.workersUsed, 2);
  const { stdout } = await ffmpeg([
    '-loglevel',
    'error',
    '-i',
    out,
    '-vf',
    'scale=9:1:flags=area',
    '-pix_fmt',
    'gray',
    '-f',
    'rawvideo',
    'pipe:1',
  ]);
  assert.equal(stdout.length, 2700);
  for (let f = 0; f < 300; f++) {
    let code = 0;
    for (let k = 0; k < 9; k++) code |= (stdout[f * 9 + k] > 127 ? 1 : 0) << k;
    assert.equal(code, f, `decoded frame ${f}`);
  }
  await fs.writeFile(
    fixture,
    html.replace(
      'const seek=f=>{frame=f;',
      `const seek=f=>{if(f===3)throw Error('intentional-frame-3');frame=f;`,
    ),
  );
  const prior = await shaFile(out);
  await assert.rejects(renderVideo(opts), /intentional-frame-3/);
  assert.equal(await shaFile(out), prior);
  const cache = path.join(p.projectRoot, '.mv-cache');
  const failed = (await fs.readdir(cache)).find((k) => k !== r.cacheKey);
  assert.ok(failed);
  const files = await fs.readdir(path.join(cache, failed));
  assert.ok(!files.includes('render.lock'));
  assert.ok(files.filter((n) => /^part-.*\.mp4$/.test(n)).length < r.chunks);
});
