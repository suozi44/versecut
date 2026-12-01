import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { cli, makeFixture } from './fixture.mjs';
const call = (...args) =>
  spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', windowsHide: true });
test('every named command --help exits 0, JSON stdout is one parseable document', () => {
  for (const name of [
    'doctor',
    'init',
    'lyrics',
    'analyze',
    'beat-click',
    'validate',
    'stills',
    'render',
    'mix',
    'lint',
    'review',
    'gallery',
  ]) {
    const r = call(name, '--help', '--json');
    assert.equal(r.status, 0, r.stderr);
    assert.match(JSON.parse(r.stdout).usage, new RegExp(`^versecut ${name} `));
    assert.equal(r.stderr, '');
  }
  const bad = call('nonesuch', '--json');
  assert.notEqual(bad.status, 0);
  assert.equal(JSON.parse(bad.stdout).passed, false);
  assert.match(bad.stderr, /^versecut:/);
});
test('doctor --compare distinguishes observed font/browser proof, optional Remotion, and drift', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'mv doctor '));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const file = path.join(root, 'report.json'),
    r = call('doctor', '--project', root, '--out', file, '--json');
  assert.equal(r.status, 0, r.stderr);
  const report = JSON.parse(r.stdout);
  assert.deepEqual(Object.keys(report.checks), ['node', 'ffmpeg', 'browser', 'fonts', 'remotion']);
  assert.equal(report.checks.browser.ok, true);
  assert.ok(report.checks.fonts.notProven);
  assert.equal(report.checks.remotion.required, false);
  assert.equal(call('doctor', '--project', root, '--compare', file, '--json').status, 0);
  report.checks.node.version = 'different';
  await fs.writeFile(file, '\uFEFF' + JSON.stringify(report));
  const drift = call('doctor', '--project', root, '--compare', file, '--json');
  assert.equal(drift.status, 1);
  assert.deepEqual(JSON.parse(drift.stdout).drift, ['node']);
});
test('init, lyrics, analyze, validate: Unicode paths, explicit draft, source/offset/same-duration substitution rejected', async (t) => {
  const p = await makeFixture();
  t.after(p.cleanup);
  const dir = path.join(p.parent, '新项目 a'),
    lrc = path.join(p.parent, 'vocal.lrc');
  await fs.writeFile(lrc, '\uFEFF[ar:原唱]\n[00:00.65]Ah\n[00:01.65]Oh');
  const init = call('init', '--dir', dir, '--audio', p.audio, '--lyrics', lrc, '--json');
  assert.equal(init.status, 0, init.stderr);
  assert.equal(JSON.parse(init.stdout).draft, true);
  assert.notEqual(call('init', '--project', dir, '--json').status, 0);
  const result = call(
    'lyrics',
    '--in',
    lrc,
    '--duration',
    '3.5',
    '--out',
    path.join(dir, 'import.json'),
    '--json',
  );
  assert.equal(JSON.parse(result.stdout).wordTimed, 0);
  assert.equal(call('analyze', '--project', dir, '--json').status, 0);
  assert.notEqual(call('validate', '--project', dir, '--json').status, 0);
  assert.equal(call('validate', '--project', p.projectRoot, '--json').status, 0);
  const cliClick = call(
    'beat-click',
    '--project',
    p.parent,
    '--audio',
    p.audio,
    '--beats',
    path.join(p.projectRoot, 'beat-events.v3.json'),
    '--out',
    path.join(p.parent, 'human.wav'),
    '--json',
  );
  assert.equal(cliClick.status, 0, cliClick.stderr);
  assert.notEqual(call('analyze', '--project', p.projectRoot, '--source-offset', '0', '--json').status, 0);
  const bp = path.join(p.projectRoot, 'beat-events.v3.json');
  await fs.writeFile(bp, JSON.stringify({ ...p.beats, sourceOffsetSec: 0.5 }));
  const mismatch = call('render', '--project', p.projectRoot, '--json');
  assert.equal(mismatch.status, 1);
  assert.match(JSON.parse(mismatch.stdout).error, /sourceOffsetSec/);
  assert.ok(!mismatch.stdout.includes(p.parent));
  await fs.writeFile(bp, JSON.stringify(p.beats));
  const bytes = await fs.readFile(p.audio);
  bytes[bytes.length - 9] ^= 1;
  await fs.writeFile(p.audio, bytes);
  const wrong = call('validate', '--project', p.projectRoot, '--json');
  assert.equal(wrong.status, 1);
  assert.match(JSON.parse(wrong.stdout).error, /SHA-256/);
});

test('strict ambiguity exits 3; gate failures exit 1; usage errors exit 2; camera checks each aspect', async (t) => {
  const p = await makeFixture();
  t.after(p.cleanup);
  const args = [
    'lint',
    '--project',
    p.projectRoot,
    '--only',
    'camera,sync',
    '--aspects',
    '16:9,9:16',
    '--json',
  ];
  await fs.writeFile(
    path.join(p.projectRoot, 'beat-events.v3.json'),
    JSON.stringify({ ...p.beats, observed: { ...p.beats.observed, dropHits: [] } }),
  );
  const r = call(...args, '--strict');
  assert.equal(r.status, 3, r.stdout + r.stderr);
  assert.deepEqual(Object.keys(JSON.parse(r.stdout).checks.camera.aspects), ['16:9', '9:16']);
  assert.equal(call('no-command', '--json').status, 2);
  const invalid = call('render', '--engine', 'remotion', '--picture-only', '--json');
  assert.equal(invalid.status, 2);
  assert.match(invalid.stderr, /unsupported/);
  const file = path.join(p.projectRoot, 'storyboard.v3.json');
  p.board.cameraKeys[0].x = -999;
  await fs.writeFile(file, JSON.stringify(p.board));
  assert.equal(call(...args, '--strict').status, 1);
});
