import { STYLE_IDS } from '../../skills/versecut/styles/index.mjs';
import { CAMERA_LIMITS } from '../../skills/versecut/runtime/motion.mjs';
// Scan the worktree that would ship, not the git object database or ignored outputs.
// Pass a local archive ref to additionally check its retired skill paths, song
// credits/caption lines and exact media blobs. A missing requested ref is an error.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { probe } from '../../skills/versecut/core/utils/media.mjs';

const cwd = fileURLToPath(new URL('../../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd, windowsHide: true, maxBuffer: 64 * 1024 ** 2 });
const list = (...args) =>
  git(...args)
    .toString('utf8')
    .split('\0')
    .filter(Boolean);
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const media = /\.(?:jpe?g|png|webp|gif|avif|wav|mp3|mp4|m4a|ogg|mov|flac)$/i;
const candidates = [...new Set(list('ls-files', '-coz', '--exclude-standard'))]
  .sort()
  .filter((p) => !/(?:^|\/)(?:node_modules|work|\.git)\//.test(p) && fs.existsSync(path.join(cwd, p)));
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
const archive = process.argv[2];
if (archive) {
  if (archive.startsWith('-')) throw new Error('Expected a local git ref');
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
const localPath =
  /(?:^|[^a-z\d+])(?:[a-z]:[\\/]+[\p{L}_][\p{L}\d_. -]{2,}|\/(?:Users|home)\/[\w.-]+|file:\/{2,3}(?:[a-z]:|localhost\/))/iu;
let mediaFiles = 0,
  textFiles = 0;
for (const name of candidates) {
  const file = path.join(cwd, name),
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
  if (localPath.test(body)) issues.push({ name, kind: 'local absolute path' });
  const folded = body.toLowerCase();
  const normalized = folded.replaceAll('\\', '/');
  // FFprobe exposes container tags, but an EXIF/XMP/RIFF field may not be mapped.
  const inside = (value) =>
    isMedia && ['utf8', 'utf16le'].some((encoding) => bytes.includes(Buffer.from(value, encoding)));
  const rawHome = /(?:[a-z]:[\\/]+(?:users|documents and settings)[\\/]+|\/(?:users|home)\/[a-z][\w.-]{2,})/i;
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
