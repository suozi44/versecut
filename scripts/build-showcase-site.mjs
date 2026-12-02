import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { STYLE_CATALOG } from '../skills/versecut/styles/index.mjs';
import { loadProject } from '../skills/versecut/core/render/project.mjs';
import { renderVideo } from '../skills/versecut/core/render/chunk-renderer.mjs';
import { buildGallery } from '../skills/versecut/core/render/gallery-builder.mjs';
import { lintCamera } from '../skills/versecut/core/gates/camera-lint.mjs';
import { lintSync } from '../skills/versecut/core/gates/sync-lint.mjs';
import { runLayoutLint } from '../skills/versecut/core/gates/layout-lint.mjs';
import { lintRhythm } from '../skills/versecut/core/gates/rhythm-lint.mjs';
import { ffmpeg, probe } from '../skills/versecut/core/utils/media.mjs';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const caps = { videoMaxBytes: 5242880, siteMaxBytes: 18874368, prePlayMaxBytes: 512000 };
export const shellFiles = ['index.html', 'styles.css', 'app.js'];
export const manifestName = 'demo-manifest.v1.json';
export const sha = (data) => createHash('sha256').update(data).digest('hex');
export const json = (data) => JSON.stringify(data, null, 2) + '\n';
export function relative(p) {
  assert.ok(
    typeof p === 'string' && p.split('/').every((s) => /^[\w-][\w.-]*$/.test(s) && !s.endsWith('.')),
    `Unsafe relative path: ${p}`,
  );
  return p;
}
export function validateSelection(s) {
  const text = (v) => assert.ok(typeof v === 'string' && v.trim(), 'Expected nonempty text');
  const bilingual = (v) => {
    text(v.en);
    text(v.zh);
  };
  assert.equal(s.schemaVersion, 1);
  bilingual(s.title);
  bilingual(s.subtitle);
  relative(s.project);
  const { spec, startSec, endSec, durationSec, fps, frames } = s.clip;
  assert.match(spec, /^\d+(?:\.\d+)?:\d+(?:\.\d+)?$/);
  assert.deepEqual(spec.split(':').map(Number), [startSec, endSec]);
  assert.ok(
    startSec >= 0 &&
      durationSec > 0 &&
      Math.abs(endSec - startSec - durationSec) < 1e-8 &&
      Number.isInteger(fps) &&
      fps > 0 &&
      Number.isInteger(frames) &&
      Math.abs(durationSec * fps - frames) < 1e-8,
  );
  assert.ok(Number.isInteger(s.galleryFrame) && s.galleryFrame >= 0);
  for (const [k, v] of Object.entries(caps))
    assert.ok(Number.isInteger(s.budgets[k]) && s.budgets[k] > 0 && s.budgets[k] <= v, `Invalid ${k}`);
  assert.deepEqual(
    s.clips.map((v) => [v.id, v.aspect]),
    [
      ['landscape-16x9', '16:9'],
      ['portrait-9x16', '9:16'],
    ],
  );
  for (const v of s.clips) {
    assert.equal(v.role, 'showcase-video');
    bilingual(v.label);
    bilingual(v.summary);
    relative(v.storyboard);
  }
  assert.deepEqual([...s.styleOrder].sort(), STYLE_CATALOG.map((v) => v.id).sort());
  assert.ok(s.chapters.length && new Set(s.chapters.map((c) => c.id)).size === s.chapters.length);
  for (const [i, c] of s.chapters.entries()) {
    for (const key of ['id', 'shotId', 'transition', 'lyric']) text(c[key]);
    bilingual(c.label);
    assert.ok(
      s.styleOrder.includes(c.styleId) &&
        Number.isFinite(c.atSec) &&
        c.atSec >= 0 &&
        c.atSec < durationSec &&
        (!i || c.atSec > s.chapters[i - 1].atSec),
    );
  }
  bilingual(s.attribution.lyricsAndStoryboard);
  bilingual(s.attribution.audioTrack);
  text(s.attribution.license);
  assert.equal(new URL(s.attribution.repoUrl).protocol, 'https:');
}
export async function meanVolume(file) {
  const { stderr } = await ffmpeg(['-i', file, '-map', '0:a:0', '-af', 'volumedetect', '-f', 'null', '-']);
  const value = Number(/mean_volume:\s*(-?[\d.]+) dB/.exec(stderr)?.[1]);
  assert.ok(
    Number.isFinite(value) && value > -60,
    'Missing or silent audio (mean_volume must exceed -60 dB)',
  );
  return value;
}
async function jpeg(input, output, width, limit, at) {
  for (const q of [4, 6, 9, 13, 20, 30]) {
    await ffmpeg([
      '-loglevel',
      'error',
      ...(at == null ? [] : ['-ss', String(at)]),
      '-i',
      input,
      '-map_metadata',
      '-1',
      '-frames:v',
      '1',
      '-vf',
      `scale=${width}:-2`,
      '-threads',
      '1',
      '-q:v',
      String(q),
      output,
    ]);
    if ((await fs.stat(output)).size <= limit) return;
  }
  throw new Error(`JPEG budget exceeded: ${path.basename(output)}`);
}
async function asset(dir, p) {
  const data = await fs.readFile(path.join(dir, p));
  return { path: p, bytes: data.length, sha256: sha(data) };
}
export async function inventory(dir, prefix = '') {
  const files = new Map();
  for (const e of await fs.readdir(path.join(dir, prefix), { withFileTypes: true })) {
    const p = relative(prefix + e.name);
    if (e.isDirectory()) for (const [k, v] of await inventory(dir, p + '/')) files.set(k, v);
    else {
      assert.ok(e.isFile(), `Not a regular file: ${p}`);
      files.set(p, (await fs.stat(path.join(dir, p))).size);
    }
  }
  return files;
}
export function totals(files, videos) {
  const bytes = (p) => {
    assert.ok(files.has(p), `Missing file: ${p}`);
    return files.get(p);
  };
  return {
    siteBytes: [...files.values()].reduce((a, b) => a + b, 0),
    prePlayBytes: [...shellFiles, manifestName, videos[0].posterPath].reduce((a, p) => a + bytes(p), 0),
    videoMaxBytes: Math.max(...videos.map((v) => bytes(v.path))),
    fileCount: files.size,
  };
}
export async function writeManifest(dir, m, budgets) {
  const files = await inventory(dir);
  // Include the manifest itself; its serialized length changes when a total gains a digit.
  for (let i = 0; i < 10; i++) {
    const data = json(m);
    files.set(manifestName, Buffer.byteLength(data));
    const actual = totals(files, m.videos);
    if (JSON.stringify(actual) === JSON.stringify(m.totals)) {
      for (const [k, limit] of Object.entries({
        siteBytes: budgets.siteMaxBytes,
        prePlayBytes: budgets.prePlayMaxBytes,
        videoMaxBytes: budgets.videoMaxBytes,
      }))
        assert.ok(actual[k] <= limit, `${k} budget exceeded`);
      await fs.writeFile(path.join(dir, manifestName), data);
      return;
    }
    m.totals = actual;
  }
  throw new Error('Manifest size did not converge');
}
async function video(s, entry, options, dir, tmp, workers, shortSide) {
  const { id, aspect, role, label, summary } = entry,
    { board, beats, fps } = await loadProject(options);
  assert.equal(board.aspect, aspect);
  assert.equal(fps, s.clip.fps);
  const tmpVideo = path.join(tmp, id + '.mp4'),
    p = `media/${id}.mp4`,
    posterPath = `media/${id}-poster.jpg`,
    reportPath = `gates/${id}.json`;
  let rendered;
  for (const [side, crf] of [
    [shortSide, 23],
    [Math.min(shortSide, 540), 28],
    [Math.min(shortSide, 540), 34],
  ]) {
    rendered = await renderVideo({
      ...options,
      aspect,
      clip: s.clip.spec,
      cacheDir: path.join(tmp, 'cache'),
      out: tmpVideo,
      shortSide: side,
      workers,
      crf,
    });
    if ((await fs.stat(tmpVideo)).size <= s.budgets.videoMaxBytes) break;
  }
  assert.ok((await fs.stat(tmpVideo)).size <= s.budgets.videoMaxBytes, 'Video budget exceeded');
  const { sound, frames, width, height, clipDurationSec: durationSec } = rendered;
  assert.equal(frames, s.clip.frames);
  assert.equal(durationSec, s.clip.durationSec);
  assert.equal(sound.offset.status, 'measured');
  assert.ok(Number.isFinite(sound.deltaLu) && Math.abs(sound.deltaLu) <= 1);
  const info = await probe(tmpVideo);
  assert.equal(info.video.codec_name, 'h264');
  assert.equal(info.audio?.codec_name, 'aac');
  const audio = {
    codec: 'aac',
    meanVolumeDb: await meanVolume(tmpVideo),
    measuredOffsetSec: sound.offset.offsetSec,
    deltaLu: sound.deltaLu,
  };
  // Board contracts/DOM use the original song clock. Pixel and audio evidence use only the delivered interval.
  const origin = board.range.startSec + s.clip.startSec;
  const allowBlack = (board.intentionalBlack ?? [])
    .map((r) => ({
      startSec: Math.max(0, r.startSec - origin),
      endSec: Math.min(durationSec, r.endSec - origin),
    }))
    .filter((r) => r.endSec > r.startSec);
  const checks = {
    camera: lintCamera(board),
    sync: lintSync(board, beats, { offset: sound.offset }),
    layout: await runLayoutLint({ ...options, aspects: [aspect] }),
    rhythm: await lintRhythm(tmpVideo, { allowBlack }),
  };
  const gateSummary = Object.fromEntries(Object.entries(checks).map(([k, v]) => [k, v.passed]));
  const report = {
    id,
    passed: Object.values(gateSummary).every((v) => v === true),
    clip: s.clip,
    sourceOffsetSec: rendered.sourceOffsetSec,
    scope: {
      camera: 'storyboard',
      sync: 'storyboard + clip AAC offset',
      layout: 'storyboard',
      rhythm: 'clip',
    },
    checks,
    sound,
    audio,
  };
  assert.ok(report.passed, `Failed gates: ${json(checks)}`);
  await fs.writeFile(path.join(dir, reportPath), json(report));
  await fs.copyFile(tmpVideo, path.join(dir, p));
  await jpeg(
    tmpVideo,
    path.join(dir, posterPath),
    aspect === '16:9' ? 960 : 540,
    120 * 1024,
    Math.min(1, durationSec / 2),
  );
  return {
    id,
    role,
    aspect,
    label,
    summary,
    width,
    height,
    durationSec,
    clipFrames: frames,
    ...(await asset(dir, p)),
    posterPath,
    posterSha256: (await asset(dir, posterPath)).sha256,
    audio,
    gates: { passed: true, reportPath, reportSha256: sha(json(report)), summary: gateSummary },
  };
}
async function main() {
  const { values: v } = parseArgs({
    options: Object.fromEntries(
      ['out-dir', 'site-src', 'selection', 'workers', 'short-side'].map((k) => [k, { type: 'string' }]),
    ),
  });
  assert.ok(v['out-dir'], '--out-dir is required');
  const out = path.resolve(v['out-dir']),
    siteSrc = path.resolve(v['site-src'] ?? path.join(root, 'site/showcase'));
  const raw = await fs.readFile(v.selection ?? path.join(root, 'site/showcase/selection.v1.json')),
    s = JSON.parse(raw);
  validateSelection(s);
  const workers = Number(v.workers ?? 2),
    shortSide = Number(v['short-side'] ?? 720);
  // Resolve even a nonexistent destination through its nearest existing parent (including symlinks).
  async function real(p) {
    try {
      return await fs.realpath(p);
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
      return path.join(await real(path.dirname(p)), path.basename(p));
    }
  }
  const dest = await real(out),
    rel = path.relative(await fs.realpath(root), dest);
  if (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep)) {
    assert.ok(
      rel &&
        rel.split(path.sep)[0] !== '.git' &&
        spawnSync('git', ['check-ignore', '-q', '--', rel + path.sep + 'index.html'], { cwd: root })
          .status === 0 &&
        !execFileSync('git', ['ls-files', '--', rel], { cwd: root }).length,
      'Output inside checkout must be ignored and untracked',
    );
  }
  for (const f of shellFiles) await fs.access(path.join(siteSrc, f));
  await fs.mkdir(dest, { recursive: true });
  // Rebuild our own site, but never overwrite arbitrary user files or follow links.
  const prior = await inventory(dest);
  const known = [
    ...shellFiles,
    manifestName,
    'media/transitions-strip.jpg',
    ...s.styleOrder.map((id) => `media/styles/${id}.jpg`),
    ...s.clips.flatMap(({ id }) => [`media/${id}.mp4`, `media/${id}-poster.jpg`, `gates/${id}.json`]),
  ].sort();
  if (prior.size) {
    assert.deepEqual(
      [...prior.keys()].sort(),
      known,
      'Output is not an existing showcase; choose an empty directory',
    );
    const previous = JSON.parse(await fs.readFile(path.join(dest, manifestName), 'utf8'));
    assert.equal(previous.schemaVersion, 1, 'Unrecognized existing showcase');
  }
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'versecut-site-')),
    dir = path.join(tmp, 'site');
  try {
    for (const d of ['media/styles', 'gates']) await fs.mkdir(path.join(dir, d), { recursive: true });
    const projectRoot = path.join(root, s.project),
      videos = [],
      styles = [];
    for (const e of s.clips) {
      console.log(`Rendering ${e.id}`);
      videos.push(
        await video(
          s,
          e,
          { projectRoot, storyboardPath: path.join(projectRoot, e.storyboard) },
          dir,
          tmp,
          workers,
          shortSide,
        ),
      );
    }
    const galleryDir = path.join(tmp, 'gallery'),
      { items } = await buildGallery({
        projectRoot,
        storyboardPath: path.join(projectRoot, s.clips[0].storyboard),
        frame: s.galleryFrame,
        outDir: galleryDir,
      });
    for (const id of s.styleOrder) {
      const { name, nameZh } = STYLE_CATALOG.find((x) => x.id === id),
        p = `media/styles/${id}.jpg`;
      await jpeg(
        path.join(galleryDir, items.find((x) => x.styleId === id).full),
        path.join(dir, p),
        960,
        102400,
      );
      const { width, height } = (await probe(path.join(dir, p))).video;
      styles.push({ id, name, nameZh, ...(await asset(dir, p)), width, height });
    }
    const strip = 'media/transitions-strip.jpg';
    await jpeg(
      path.join(root, 'docs/assets/versecut-transitions-strip.jpg'),
      path.join(dir, strip),
      960,
      200 * 1024,
    );
    for (const f of shellFiles) await fs.copyFile(path.join(siteSrc, f), path.join(dir, f));
    const { title, subtitle, clip, chapters, attribution } = s;
    const m = {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
      selectionSha256: sha(raw),
      title,
      subtitle,
      clip,
      chapters,
      videos,
      styles,
      transitionsStrip: await asset(dir, strip),
      totals: {},
      attribution,
    };
    await writeManifest(dir, m, s.budgets);
    // Publish manifest last, after replacing its referenced assets.
    for (const f of [...known.filter((k) => k !== manifestName), manifestName]) {
      const target = path.join(dest, f);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.copyFile(path.join(dir, f), target, prior.has(f) ? 0 : fs.constants.COPYFILE_EXCL);
    }
    console.log(json(m.totals));
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
