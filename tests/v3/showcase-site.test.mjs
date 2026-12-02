import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { ffmpeg } from '../../skills/versecut/core/utils/media.mjs';
import { root, json, sha, manifestName, writeManifest } from '../../scripts/build-showcase-site.mjs';
const build = 'scripts/build-showcase-site.mjs',
  audit = 'tests/v3/audit-release.mjs';
const run = (...args) =>
  spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', windowsHide: true, timeout: 600000 });
const green = (r) => assert.equal(r.status, 0, [r.error, r.stderr, r.stdout].join('\n'));
const red = (r, reason) => {
  assert.equal(r.status, 1);
  assert.match(r.stderr + r.stdout, reason);
};
test('npm dry-run pack is installable and stays within compressed budget', () => {
  const r = run('scripts/verify-npm-pack.mjs', '--json');
  green(r);
  assert.equal(JSON.parse(r.stdout).passed, true);
});
test('explicit nonexistent archive is not silently skipped', () => {
  red(run(audit, '--archive', 'missing-ref-for-negative-test'), /rev-parse|Needed a single revision/);
});
test('build a short real showcase and independently audit mutations', async (t) => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'versecut-site-test-'));
  t.after(() => fs.rm(tmp, { recursive: true, force: true }));
  const good = path.join(tmp, 'good'),
    selection = path.join(tmp, 'selection.json');
  const s = JSON.parse(await fs.readFile(path.join(root, 'site/showcase/selection.v1.json'), 'utf8'));
  s.clip = { spec: '19.0:21.0', startSec: 19, endSec: 21, durationSec: 2, fps: 30, frames: 60 };
  s.chapters = [{ ...s.chapters[0], atSec: 1.3 }];
  s.teaser = { startSec: 0, durationSec: 1.5, maxBytes: 500000 };
  delete s.contrast;
  await fs.writeFile(selection, json(s));
  green(run(build, '--out-dir', good, '--selection', selection, '--short-side', '180', '--workers', '1'));
  const scan = (dir, ...args) => run(audit, '--artifact-dir', dir, '--selection', selection, ...args);
  const ok = scan(good);
  green(ok);
  assert.equal(JSON.parse(ok.stdout).passed, true);
  const raw = await fs.readFile(path.join(good, manifestName)),
    original = JSON.parse(raw);
  assert.equal(original.styles.length, 11);
  assert.equal(original.videos.length, 2);
  async function mutation(title, reason, edit) {
    await t.test(title, async () => {
      const dir = await fs.mkdtemp(path.join(tmp, 'case-'));
      await fs.cp(good, dir, { recursive: true });
      const m = structuredClone(original),
        receipt = path.join(tmp, 'receipt.json');
      const args = await edit({ dir, m, receipt, first: m.videos[0] });
      await fs.writeFile(path.join(dir, manifestName), json(m));
      red(scan(dir, ...(args ?? [])), reason);
    });
  }
  await mutation('private absolute path in site text', /local absolute path/, async ({ dir, m }) => {
    await fs.appendFile(path.join(dir, 'app.js'), ['', 'Users', 'private-user', 'project'].join('/'));
    await writeManifest(dir, m, s.budgets);
  });
  await mutation(
    'oversized total, including unlisted files',
    /Site exceeds total budget/,
    async ({ dir }) => fs.writeFile(path.join(dir, 'padding.bin'), Buffer.alloc(s.budgets.siteMaxBytes)),
  );
  await mutation('oversized video', /exceeds byte budget/, async ({ dir, first }) =>
    fs.writeFile(path.join(dir, first.path), Buffer.alloc(s.budgets.videoMaxBytes + 1)),
  );
  await mutation('preplay footprint', /Pre-play budget/, async ({ dir }) =>
    fs.appendFile(path.join(dir, 'styles.css'), ' '.repeat(s.budgets.prePlayMaxBytes)),
  );
  await mutation('silent stream with correct hash', /silent audio/, async ({ dir, first }) => {
    const file = path.join(dir, first.path),
      out = path.join(tmp, 'silent.mp4');
    await ffmpeg([
      '-loglevel',
      'error',
      '-i',
      file,
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=48000:cl=stereo',
      '-map',
      '0:v',
      '-map',
      '1:a',
      '-t',
      '2',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      out,
    ]);
    await fs.copyFile(out, file);
    const b = await fs.readFile(file);
    first.sha256 = sha(b);
    first.bytes = b.length;
  });
  await mutation('altered media hash', /SHA-256 mismatch/, async ({ first }) => {
    first.sha256 = 'a'.repeat(64);
  });
  for (const [label, invalid] of [
    ['traversal', '../other.mp4'],
    ['absolute', path.resolve(tmp, 'other.mp4')],
    ['URL', 'https://example.invalid/movie'],
  ])
    await mutation(label, /Unsafe relative path/, async ({ first }) => {
      first.path = invalid;
    });
  await mutation(
    'failed gate report even with updated hash',
    /gates did not pass/,
    async ({ first, dir }) => {
      const p = path.join(dir, first.gates.reportPath),
        report = JSON.parse(await fs.readFile(p));
      report.passed = false;
      await fs.writeFile(p, json(report));
      first.gates.reportSha256 = sha(json(report));
    },
  );
  const validReceipt = { passed: true, sourceCommit: original.sourceCommit, manifestSha256: sha(raw) };
  const receipt = path.join(tmp, 'receipt.json');
  await fs.writeFile(receipt, json(validReceipt));
  green(scan(good, '--receipt', receipt));
  for (const [field, value, reason] of [
    ['passed', false, /receipt did not pass/],
    ['sourceCommit', 'wrong', /Receipt commit mismatch/],
    ['manifestSha256', 'wrong', /Receipt manifest SHA-256 mismatch/],
  ])
    await mutation(`invalid receipt: ${field}`, reason, async ({ receipt }) => {
      await fs.writeFile(receipt, json({ ...validReceipt, [field]: value }));
      return ['--receipt', receipt];
    });
});

// Copy only the release inputs; the real index and checkout stay completely untouched.
test('worktree budget includes forcibly tracked ignored paths and forbids video/GIF', async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'versecut-tree-test-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  for (const p of ['skills', 'scripts', 'tests/v3/audit-release.mjs', '.gitignore']) {
    await fs.mkdir(path.dirname(path.join(dir, p)), { recursive: true });
    await fs.cp(path.join(root, p), path.join(dir, p), { recursive: true });
  }
  const git = (...args) => execFileSync('git', args, { cwd: dir, windowsHide: true });
  git('init', '--quiet');
  const scan = () =>
    spawnSync(process.execPath, [audit], { cwd: dir, encoding: 'utf8', windowsHide: true });
  await fs.mkdir(path.join(dir, 'work'));
  const media = 'work/hidden.GIF',
    pad = 'work/oversized.bin';
  await fs.writeFile(path.join(dir, media), 'not a deliverable');
  git('add', '-f', '--', media);
  red(scan(), /Tracked generated video\/GIF/);
  git('rm', '-q', '--cached', '--', media);
  await fs.writeFile(path.join(dir, pad), Buffer.alloc(13000001));
  git('add', '-f', '--', pad);
  red(scan(), /Worktree byte budget exceeded/);
});
