import { STYLE_IDS } from '../../skills/versecut/styles/index.mjs';
import { CAMERA_LIMITS } from '../../skills/versecut/runtime/motion.mjs';
// Scan the worktree that would ship, not the git object database or ignored outputs.
// Pass a local archive ref to additionally check its retired skill paths, song
// credits/caption lines and exact media blobs. A missing requested ref is an error.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import {
  caps,
  shellFiles,
  manifestName,
  sha,
  relative,
  inventory,
  totals,
  validateSelection,
  meanVolume,
} from '../../scripts/build-showcase-site.mjs';
import { probe } from '../../skills/versecut/core/utils/media.mjs';

const cwd = fileURLToPath(new URL('../../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd, windowsHide: true, maxBuffer: 64 * 1024 ** 2 });
const list = (...args) =>
  git(...args)
    .toString('utf8')
    .split('\0')
    .filter(Boolean);
const { values, positionals } = parseArgs({
  options: Object.fromEntries(
    ['archive', 'artifact-dir', 'receipt', 'selection'].map((k) => [k, { type: 'string' }]),
  ),
  allowPositionals: true,
});
assert.ok(
  positionals.length <= 1 && !(values.archive !== undefined && positionals.length),
  'Specify one archive ref',
);
const archive = values.archive ?? positionals[0];
const artifact = values['artifact-dir'] === undefined ? null : fs.realpathSync(values['artifact-dir']);
assert.ok(
  values.receipt === undefined || (values.receipt && artifact),
  '--receipt requires a file and --artifact-dir',
);
const media = /\.(?:jpe?g|png|webp|gif|avif|wav|mp3|mp4|m4a|ogg|mov|webm|flac)$/i;
const files = artifact ? await inventory(artifact) : null;
const candidates = artifact
  ? [...files.keys()]
  : [...new Set(list('ls-files', '-coz', '--exclude-standard'))]
      .sort()
      .filter((p) => fs.existsSync(path.join(cwd, p)));
const paths = new Set(),
  signatures = new Set(),
  oldMedia = new Set(),
  issues = [];
const docs = (name) => fs.readFileSync(path.join(cwd, 'skills/versecut', name), 'utf8');
const manual = docs('SKILL.md'),
  guide = docs('core/README.md'),
  cli = docs('core/cli.mjs');
for (const [name, ok] of [
  [
    'style count',
    manual.includes(`${STYLE_IDS.length} 画风`) &&
      guide.includes(`${STYLE_IDS.length} 画风`) &&
      cli.includes(`${STYLE_IDS.length} full-resolution`),
  ],
  [
    'PUNCH ceiling',
    [manual, guide, docs('references/beat-and-camera.md')].every((s) =>
      s.includes(String(CAMERA_LIMITS.maxPunchAmp)),
    ),
  ],
  [
    'layer order',
    [manual, guide].every((s) =>
      /#bg-layer[^\n]+#world-mount[^\n]+#fore-layer[^\n]+#transition-layer[^\n]+#fx-layer[^\n]+#subtitle-layer/.test(
        s,
      ),
    ),
  ],
])
  if (!ok) issues.push({ name, kind: 'documentation drift' });

if (archive !== undefined) {
  if (!archive || archive.startsWith('-')) throw new Error('Expected a local git ref');
  const commit = git('rev-parse', '--verify', `${archive}^{commit}`).toString().trim();
  const tree = list('ls-tree', '-rz', '--name-only', commit);
  const blobs = (p) => git('cat-file', 'blob', `${commit}:${p}`);
  const cores = tree.filter((p) => p.endsWith('/assets/scenes/core.mjs'));
  if (!cores.length) throw new Error('Expected the legacy showcase in the supplied archive ref');
  for (const p of cores) {
    paths.add(p.slice(0, -'/assets/scenes/core.mjs'.length));
    const source = blobs(p).toString('utf8');
    for (const [, value] of source.matchAll(/(?:\b(?:text|en):\s*|\bDEFAULT_SEED\s*=\s*)'([^'\n]+)'/g))
      signatures.add(value);
    const artist = /^\/\/.*?[—–]+\s*(.*?)\s*\/\s*.+/m.exec(source)?.[1];
    if (artist) signatures.add(artist);
  }
  for (const p of tree.filter(
    (p) => /^docs\/.*\.md$/i.test(p) || p.endsWith('/references/production-cases.md'),
  )) {
    const text = blobs(p).toString('utf8');
    for (const [, title] of text.matchAll(/《([^》\n]{1,70})》/g)) {
      if (title === '标题') continue;
      signatures.add(`《${title}》`);
      if (/^[\p{Script=Han}]{3,8}$/u.test(title)) signatures.add(title);
    }
    for (const [, author] of text.matchAll(/《[^》\n]+》\s*([A-Z][A-Z0-9]{5,})\b/g)) signatures.add(author);
  }
  for (const p of tree.filter((p) => media.test(p))) oldMedia.add(sha(blobs(p)));
}
const sumBytes = candidates.reduce((sum, p) => sum + fs.statSync(path.join(artifact ?? cwd, p)).size, 0);
if (artifact) {
  const selectionBytes = fs.readFileSync(
    values.selection ?? path.join(cwd, 'site/showcase/selection.v1.json'),
  );
  const s = JSON.parse(selectionBytes);
  validateSelection(s);
  const m = JSON.parse(fs.readFileSync(path.join(artifact, manifestName), 'utf8'));
  assert.equal(m.schemaVersion, 1);
  assert.equal(m.sourceCommit, git('rev-parse', 'HEAD').toString().trim(), 'Source commit mismatch');
  assert.equal(m.selectionSha256, sha(selectionBytes), 'Selection SHA-256 mismatch');
  assert.ok(Number.isFinite(Date.parse(m.generatedAt)), 'Invalid generation date');
  for (const k of ['clip', 'chapters', 'title', 'subtitle', 'attribution'])
    assert.deepEqual(m[k], s[k], `Selection differs: ${k}`);
  assert.deepEqual(
    m.videos.map((v) => v.id),
    s.clips.map((v) => v.id),
  );
  assert.deepEqual(
    m.styles.map((v) => v.id),
    s.styleOrder,
  );
  assert.ok(sumBytes <= s.budgets.siteMaxBytes, 'Site exceeds total budget');
  const expected = new Set([...shellFiles, manifestName]);
  function check(p, digest, limit) {
    relative(p);
    assert.ok(files.has(p), `Missing file: ${p}`);
    assert.ok(!expected.has(p), `Reused file: ${p}`);
    expected.add(p);
    assert.ok(files.get(p) <= limit, `File exceeds byte budget: ${p}`);
    const data = fs.readFileSync(path.join(artifact, p));
    assert.equal(sha(data), digest, `SHA-256 mismatch: ${p}`);
    return data;
  }
  const verifyVideoEntry = async (v, expectedClip, expectedMeta) => {
    for (const k of ['role', 'aspect', 'label', 'summary']) assert.deepEqual(v[k], expectedMeta[k]);
    check(v.path, v.sha256, Math.min(caps.videoMaxBytes, s.budgets.videoMaxBytes));
    assert.equal(v.bytes, files.get(v.path));
    check(v.posterPath, v.posterSha256, 180 * 1024);
    const report = JSON.parse(check(v.gates.reportPath, v.gates.reportSha256, s.budgets.siteMaxBytes));
    assert.ok(v.gates.passed === true && report.passed === true, 'Video gates did not pass');
    for (const k of ['camera', 'sync', 'layout', 'rhythm'])
      assert.ok(v.gates.summary[k] === true && report.checks[k].passed === true, `Failed ${k} gate`);
    assert.equal(report.id, v.id);
    assert.deepEqual(report.clip, expectedClip);
    assert.deepEqual(report.audio, v.audio);
    const file = path.join(artifact, v.path),
      info = await probe(file);
    assert.equal(info.audio?.codec_name, 'aac', 'Missing AAC');
    assert.equal(info.video?.codec_name, 'h264');
    const db = await meanVolume(file);
    assert.ok(
      Math.abs(db - v.audio.meanVolumeDb) < 0.11 && v.audio.codec === 'aac',
      'Audio metadata mismatch',
    );
    assert.equal(info.video.width, v.width);
    assert.equal(info.video.height, v.height);
    const [w, h] = v.aspect.split(':').map(Number);
    assert.ok(Math.abs(v.width - (v.height * w) / h) <= 2, 'Aspect mismatch');
    assert.equal(Number(info.video.nb_frames), expectedClip.frames);
    assert.equal(v.clipFrames, expectedClip.frames);
    assert.equal(v.durationSec, expectedClip.durationSec);
    assert.ok(Math.abs(info.durationSec - v.durationSec) <= 1 / expectedClip.fps, 'Duration mismatch');
    assert.ok(
      Number.isFinite(v.audio.measuredOffsetSec) &&
        Math.abs(v.audio.measuredOffsetSec) <= 1 / expectedClip.fps &&
        Number.isFinite(v.audio.deltaLu) &&
        Math.abs(v.audio.deltaLu) <= 1,
      'Unverified offset/loudness',
    );
  };
  for (const [i, v] of m.videos.entries()) {
    await verifyVideoEntry(v, m.clip, s.clips[i]);
  }
  if (m.contrast) {
    assert.ok(s.contrast, 'Unexpected contrast clip in manifest');
    await verifyVideoEntry(m.contrast, s.contrast.clip, {
      role: 'contrast-video',
      aspect: s.contrast.aspect,
      label: s.contrast.title,
      summary: s.contrast.summary,
    });
  }
  if (m.teaser) {
    assert.ok(s.teaser, 'Unexpected teaser in manifest');
    check(m.teaser.path, m.teaser.sha256, s.teaser.maxBytes);
    assert.equal(m.teaser.bytes, files.get(m.teaser.path));
    const tInfo = await probe(path.join(artifact, m.teaser.path));
    assert.equal(tInfo.video?.codec_name, 'h264');
    assert.equal(tInfo.audio ?? null, null, 'Hero teaser must be muted (no audio stream)');
  }
  for (const item of [...m.styles, m.transitionsStrip]) {
    check(item.path, item.sha256, s.budgets.siteMaxBytes);
    assert.equal(item.bytes, files.get(item.path));
  }
  const allVideos = [...m.videos, ...(m.contrast ? [m.contrast] : [])];
  const sizes = totals(files, allVideos);
  assert.ok(sizes.prePlayBytes <= s.budgets.prePlayMaxBytes, 'Pre-play budget exceeded');
  assert.deepEqual(sizes, m.totals, 'Declared totals differ from disk');
  assert.deepEqual([...files.keys()].sort(), [...expected].sort(), 'Unexpected artifact file');
  if (values.receipt) {
    const receipt = JSON.parse(fs.readFileSync(values.receipt, 'utf8'));
    assert.equal(receipt.passed, true, 'Release receipt did not pass');
    assert.equal(receipt.sourceCommit, m.sourceCommit, 'Receipt commit mismatch');
    assert.equal(
      receipt.manifestSha256,
      sha(fs.readFileSync(path.join(artifact, manifestName))),
      'Receipt manifest SHA-256 mismatch',
    );
  }
} else {
  assert.ok(sumBytes <= 13000000, 'Worktree byte budget exceeded');
  for (const p of list('ls-files', '-z'))
    assert.ok(!/\.(?:mp4|mov|webm|gif)$/i.test(p), `Tracked generated video/GIF: ${p}`);
}
const localPath =
  /(?:^|[^a-z\d+])(?:[a-z]:[\\/]+[\p{L}_][\p{L}\d_. -]{2,}|\/(?:Users|home)\/[\w.-]+|file:\/{2,3}(?:[a-z]:|localhost\/))/iu;
let mediaFiles = 0,
  textFiles = 0;
for (const name of candidates) {
  const file = path.join(artifact ?? cwd, name),
    bytes = fs.readFileSync(file);
  let text;
  const isMedia = media.test(name);
  if (isMedia) {
    mediaFiles++;
    if (oldMedia.has(sha(bytes))) issues.push({ name, kind: 'archived media blob' });
    const info = await probe(file);
    text = JSON.stringify([info.format.tags, ...info.streams.map((s) => s.tags)]);
  } else {
    textFiles++;
    text = bytes.subarray(0, 2).equals(Buffer.from([0xff, 0xfe]))
      ? bytes.toString('utf16le')
      : bytes.toString('utf8');
  }
  const body = `${name}\n${text}`;
  const unixPrivate =
    /(?:^|[\s"'=(])(?:~\/|\/(?:tmp|root|var\/tmp|private\/var\/folders|mnt\/[a-z])\/)[^\s"'<>]+/i;
  if (localPath.test(body) || (artifact && unixPrivate.test(body)))
    issues.push({ name, kind: 'local absolute path' });
  const folded = body.toLowerCase();
  const normalized = folded.replaceAll('\\', '/');
  // FFprobe exposes container tags, but an EXIF/XMP/RIFF field may not be mapped.
  const inside = (value) =>
    isMedia && ['utf8', 'utf16le'].some((encoding) => bytes.includes(Buffer.from(value, encoding)));
  const rawHome =
    /(?:[a-z]:[\\/]+(?:users|documents and settings)[\\/]+|\/(?:users|home)\/[a-z][\w.-]{2,})/i;
  if (isMedia && ['latin1', 'utf16le'].some((enc) => rawHome.test(bytes.toString(enc))))
    issues.push({ name, kind: 'embedded home directory' });
  if (
    [...paths].some(
      (p) => normalized.includes(p.toLowerCase()) || inside(p) || inside(p.replaceAll('/', '\\')),
    )
  )
    issues.push({ name, kind: 'retired skill path' });
  if ([...signatures].some((s) => folded.includes(s.toLowerCase()) || inside(s)))
    issues.push({ name, kind: 'archived song/case signature' });
}
const result = {
  passed: !issues.length,
  scannedBytes: sumBytes,
  candidates: candidates.length,
  textFiles,
  mediaFiles,
  archive: archive ?? null,
  archivedSignatures: signatures.size,
  archivedMediaBlobs: oldMedia.size,
  issues,
};
console.log(JSON.stringify(result, null, 2));
if (issues.length) process.exitCode = 1;
