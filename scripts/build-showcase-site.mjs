import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { STYLE_CATALOG } from '../skills/versecut/styles/index.mjs';
import { TRANSITION_TYPES as SUPPORTED_TRANSITIONS } from '../skills/versecut/core/schema/validate-storyboard.mjs';
import { loadProject } from '../skills/versecut/core/render/project.mjs';
import { renderVideo } from '../skills/versecut/core/render/chunk-renderer.mjs';
import { buildGallery } from '../skills/versecut/core/render/gallery-builder.mjs';
import { lintCamera } from '../skills/versecut/core/gates/camera-lint.mjs';
import { lintSync } from '../skills/versecut/core/gates/sync-lint.mjs';
import { runLayoutLint } from '../skills/versecut/core/gates/layout-lint.mjs';
import { lintRhythm } from '../skills/versecut/core/gates/rhythm-lint.mjs';
import { ffmpeg, probe } from '../skills/versecut/core/utils/media.mjs';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const caps = { videoMaxBytes: 8388608, siteMaxBytes: 28000000, prePlayMaxBytes: 512000 };
export const shellFiles = ['index.html', 'styles.css', 'app.js'];
export const manifestName = 'demo-manifest.v1.json';
export const EDITORIAL_TRANSITIONS = ['cut', 'dissolve', 'mist'];
export const sha = (data) => createHash('sha256').update(data).digest('hex');
export const json = (data) => JSON.stringify(data, null, 2) + '\n';

export function buildCatalogStats() {
  const allTransitions = [...SUPPORTED_TRANSITIONS];
  const editorial = allTransitions.filter((t) => EDITORIAL_TRANSITIONS.includes(t));
  const physical = allTransitions.filter((t) => !EDITORIAL_TRANSITIONS.includes(t));
  return {
    styleCount: STYLE_CATALOG.length,
    totalTransitions: allTransitions.length,
    physicalTransitions: physical.length,
    editorialTransitions: editorial.length,
    physicalTransitionNames: physical,
    editorialTransitionNames: editorial,
    transitionNames: allTransitions,
  };
}

export function relative(p) {
  assert.ok(
    typeof p === 'string' && p.split('/').every((s) => /^[\w-][\w.-]*$/.test(s) && !s.endsWith('.')),
    `Unsafe relative path: ${p}`,
  );
  return p;
}

function validateClipSpec(clip) {
  const { spec, startSec, endSec, durationSec, fps, frames } = clip;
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
  validateClipSpec(s.clip);
  assert.ok(Number.isInteger(s.galleryFrame) && s.galleryFrame >= 0);
  if (s.galleryFrames != null) {
    assert.equal(typeof s.galleryFrames, 'object');
    assert.deepEqual(Object.keys(s.galleryFrames).sort(), STYLE_CATALOG.map((v) => v.id).sort());
    for (const f of Object.values(s.galleryFrames)) assert.ok(Number.isInteger(f) && f >= 0);
  }
  if (s.teaser != null) {
    assert.ok(
      Number.isFinite(s.teaser.startSec) &&
        s.teaser.startSec >= 0 &&
        Number.isFinite(s.teaser.durationSec) &&
        s.teaser.durationSec > 0 &&
        Number.isInteger(s.teaser.maxBytes) &&
        s.teaser.maxBytes > 0 &&
        s.teaser.maxBytes <= 1048576,
      'Invalid teaser config',
    );
  }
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
  if (s.contrast != null) {
    text(s.contrast.id);
    relative(s.contrast.project);
    relative(s.contrast.storyboard);
    assert.equal(s.contrast.aspect, '16:9');
    validateClipSpec(s.contrast.clip);
    bilingual(s.contrast.title);
    bilingual(s.contrast.badge);
    bilingual(s.contrast.summary);
  }
  assert.deepEqual([...s.styleOrder].sort(), STYLE_CATALOG.map((v) => v.id).sort());
  assert.ok(s.chapters.length && new Set(s.chapters.map((c) => c.id)).size === s.chapters.length);
  for (const [i, c] of s.chapters.entries()) {
    for (const key of ['id', 'shotId', 'transition', 'lyric']) text(c[key]);
    assert.ok(SUPPORTED_TRANSITIONS.includes(c.transition), `Unsupported chapter transition: ${c.transition}`);
    bilingual(c.label);
    assert.ok(
      s.styleOrder.includes(c.styleId) &&
        Number.isFinite(c.atSec) &&
        c.atSec >= 0 &&
        c.atSec < s.clip.durationSec &&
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
  for (const q of [3, 5, 8, 12, 18, 26]) {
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
  for (let i = 0; i < 10; i++) {
    const data = json(m);
    files.set(manifestName, Buffer.byteLength(data));
    const allVideos = [...m.videos, ...(m.contrast ? [m.contrast] : [])];
    const actual = totals(files, allVideos);
    if (JSON.stringify(actual) === JSON.stringify(m.totals)) {
      for (const [k, limit] of Object.entries({
        siteBytes: budgets.siteMaxBytes,
        prePlayBytes: budgets.prePlayMaxBytes,
        videoMaxBytes: budgets.videoMaxBytes,
      }))
        assert.ok(actual[k] <= limit, `${k} budget exceeded (${actual[k]} > ${limit})`);
      await fs.writeFile(path.join(dir, manifestName), data);
      return;
    }
    m.totals = actual;
  }
  throw new Error('Manifest size did not converge');
}

async function renderCheckedClip(clipSpec, entry, options, dir, tmp, workers, shortSide, videoMaxBytes, posterAtSec) {
  const { id, aspect, role, label, summary } = entry,
    { board, beats, fps } = await loadProject(options);
  assert.equal(board.aspect, aspect);
  assert.equal(fps, clipSpec.fps);
  const tmpVideo = path.join(tmp, id + '.mp4'),
    p = `media/${id}.mp4`,
    posterPath = `media/${id}-poster.jpg`,
    reportPath = `gates/${id}.json`;
  let rendered;
  for (const [side, crf] of [
    [shortSide, 20],
    [shortSide, 24],
    [Math.min(shortSide, 540), 28],
    [Math.min(shortSide, 540), 34],
  ]) {
    rendered = await renderVideo({
      ...options,
      aspect,
      clip: clipSpec.spec,
      cacheDir: path.join(tmp, 'cache-' + id),
      out: tmpVideo,
      shortSide: side,
      workers,
      crf,
    });
    if ((await fs.stat(tmpVideo)).size <= videoMaxBytes) break;
  }
  assert.ok((await fs.stat(tmpVideo)).size <= videoMaxBytes, `Video budget exceeded: ${id}`);
  const { sound, frames, width, height, clipDurationSec: durationSec } = rendered;
  assert.equal(frames, clipSpec.frames);
  assert.equal(durationSec, clipSpec.durationSec);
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
  const origin = board.range.startSec + clipSpec.startSec;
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
    clip: clipSpec,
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
  assert.ok(report.passed, `Failed gates (${id}): ${json(checks)}`);
  await fs.writeFile(path.join(dir, reportPath), json(report));
  await fs.copyFile(tmpVideo, path.join(dir, p));
  const safePosterAt =
    Number.isFinite(posterAtSec) && posterAtSec >= 0 && posterAtSec < durationSec
      ? posterAtSec
      : Math.min(1, durationSec / 2);
  await jpeg(
    tmpVideo,
    path.join(dir, posterPath),
    aspect === '16:9' ? 1280 : 540,
    180 * 1024,
    safePosterAt,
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

async function buildMutedTeaser(sourceMp4, outMp4, startSec, durationSec, maxBytes) {
  for (const [width, crf, fps] of [
    [960, 26, 24],
    [854, 30, 24],
    [720, 33, 20],
  ]) {
    await ffmpeg([
      '-loglevel',
      'error',
      '-ss',
      String(startSec),
      '-t',
      String(durationSec),
      '-i',
      sourceMp4,
      '-an',
      '-map_metadata',
      '-1',
      '-vf',
      `fps=${fps},scale=${width}:-2:flags=lanczos`,
      '-c:v',
      'libx264',
      '-preset',
      'slow',
      '-crf',
      String(crf),
      '-pix_fmt',
      'yuv420p',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-movflags',
      '+faststart',
      outMp4,
    ]);
    if ((await fs.stat(outMp4)).size <= maxBytes) return;
  }
  throw new Error(`Teaser budget exceeded (${maxBytes} bytes)`);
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

  const hasTeaser = Boolean(s.teaser);
  const hasContrast = Boolean(s.contrast);
  const known = [
    ...shellFiles,
    manifestName,
    'media/transitions-strip.jpg',
    ...(hasTeaser ? ['media/hero-teaser.mp4'] : []),
    ...s.styleOrder.map((id) => `media/styles/${id}.jpg`),
    ...s.clips.flatMap(({ id }) => [`media/${id}.mp4`, `media/${id}-poster.jpg`, `gates/${id}.json`]),
    ...(hasContrast
      ? [
          `media/${s.contrast.id}.mp4`,
          `media/${s.contrast.id}-poster.jpg`,
          `gates/${s.contrast.id}.json`,
        ]
      : []),
  ].sort();

  const prior = await inventory(dest);
  if (prior.size) {
    assert.ok(prior.has(manifestName), 'Output is not an existing showcase; choose an empty directory');
    const previous = JSON.parse(await fs.readFile(path.join(dest, manifestName), 'utf8'));
    assert.equal(previous.schemaVersion, 1, 'Unrecognized existing showcase');
    for (const oldFile of prior.keys()) {
      if (!known.includes(oldFile)) await fs.rm(path.join(dest, oldFile), { force: true });
    }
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
        await renderCheckedClip(
          s.clip,
          e,
          { projectRoot, storyboardPath: path.join(projectRoot, e.storyboard) },
          dir,
          tmp,
          workers,
          shortSide,
          s.budgets.videoMaxBytes,
          s.posterAtSec,
        ),
      );
    }

    let teaserMeta = null;
    if (hasTeaser) {
      const teaserRel = 'media/hero-teaser.mp4';
      const tStart = s.teaser.startSec < s.clip.durationSec ? s.teaser.startSec : 0;
      const tDur = Math.min(s.teaser.durationSec, Math.max(1, s.clip.durationSec - tStart));
      await buildMutedTeaser(
        path.join(dir, videos[0].path),
        path.join(dir, teaserRel),
        tStart,
        tDur,
        s.teaser.maxBytes,
      );
      const tInfo = await probe(path.join(dir, teaserRel));
      teaserMeta = {
        ...(await asset(dir, teaserRel)),
        startSec: tStart,
        durationSec: tDur,
        width: tInfo.video.width,
        height: tInfo.video.height,
      };
    }

    let contrastMeta = null;
    if (hasContrast) {
      console.log(`Rendering contrast ${s.contrast.id}`);
      const cRoot = path.join(root, s.contrast.project);
      const cClip = await renderCheckedClip(
        s.contrast.clip,
        {
          id: s.contrast.id,
          aspect: s.contrast.aspect,
          role: 'contrast-video',
          label: s.contrast.title,
          summary: s.contrast.summary,
        },
        { projectRoot: cRoot, storyboardPath: path.join(cRoot, s.contrast.storyboard) },
        dir,
        tmp,
        workers,
        shortSide,
        s.budgets.videoMaxBytes,
        s.contrast.posterAtSec,
      );
      contrastMeta = {
        ...cClip,
        badge: s.contrast.badge,
        metrics: s.contrast.metrics,
        clip: s.contrast.clip,
      };
    }

    const galleryDir = path.join(tmp, 'gallery'),
      { items } = await buildGallery({
        projectRoot,
        storyboardPath: path.join(projectRoot, s.clips[0].storyboard),
        frame: s.galleryFrame,
        framesByStyle: s.galleryFrames ?? null,
        strictCleanFrame: Boolean(s.galleryFrames),
        outDir: galleryDir,
      });
    for (const id of s.styleOrder) {
      const cat = STYLE_CATALOG.find((x) => x.id === id),
        item = items.find((x) => x.styleId === id),
        p = `media/styles/${id}.jpg`;
      await jpeg(path.join(galleryDir, item.full), path.join(dir, p), 1280, 180 * 1024);
      const { width, height } = (await probe(path.join(dir, p))).video;
      styles.push({
        id,
        name: cat.name,
        nameZh: cat.nameZh,
        frame: item.frame,
        ...(await asset(dir, p)),
        width,
        height,
      });
    }

    const strip = 'media/transitions-strip.jpg';
    await jpeg(
      path.join(root, 'docs/assets/versecut-transitions-strip.jpg'),
      path.join(dir, strip),
      1280,
      240 * 1024,
    );
    for (const f of shellFiles) await fs.copyFile(path.join(siteSrc, f), path.join(dir, f));

    const { title, subtitle, clip, chapters, attribution } = s;
    const m = {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
      selectionSha256: sha(raw),
      catalogStats: buildCatalogStats(),
      title,
      subtitle,
      clip,
      chapters,
      teaser: teaserMeta,
      videos,
      contrast: contrastMeta,
      styles,
      transitionsStrip: await asset(dir, strip),
      totals: {},
      attribution,
    };
    await writeManifest(dir, m, s.budgets);
    for (const f of [...known.filter((k) => k !== manifestName), manifestName]) {
      const target = path.join(dest, f);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.copyFile(path.join(dir, f), target);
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
