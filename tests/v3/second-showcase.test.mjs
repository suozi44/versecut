import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { execute } from '../../skills/versecut/core/cli.mjs';
import { measureLoudness } from '../../skills/versecut/core/audio/loudness-offset.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)),
  project = path.join(root, 'examples', 'midnight-express-en');
const args = ['--project', project];
const read = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));
async function temp(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'versecut-second-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }));
  return dir;
}

test('npm pack excludes second showcase; both boards reuse kinetic-transit-chase without custom runtime code', async () => {
  const cmd = ['pack', '--dry-run', '--json', '--ignore-scripts'],
    win = process.platform === 'win32';
  const [pack] = JSON.parse(
    execFileSync(win ? 'cmd.exe' : 'npm', win ? ['/d', '/c', 'npm.cmd', ...cmd] : cmd, {
      cwd: root,
      encoding: 'utf8',
      windowsHide: true,
    }),
  );
  assert.ok(!pack.files.some((f) => /(?:^|\/)midnight-express(?:-en\/|\.(?:ogg|mp3)$)/.test(f.path)));
  const recipe = await fs.readFile(
    path.join(root, 'skills/versecut/references/recipes/kinetic-transit-chase.md'),
    'utf8',
  );
  const arc = ['alley-lantern', 'rooftop-dawn', 'starlight-horizon'];
  for (const scene of arc) assert.ok(recipe.includes(scene));
  for (const dir of [project, path.join(root, 'skills/versecut/showcase/rainy-window-song')]) {
    const b = await read(path.join(dir, 'storyboard.v3.json'));
    assert.equal(b.customSceneModule, undefined);
    let cursor = -1;
    for (const scene of arc) {
      cursor = b.shots.findIndex((s, i) => i > cursor && s.sceneType === scene);
      assert.notEqual(cursor, -1, scene);
      const shot = b.shots[cursor];
      assert.ok(shot.hero.action && shot.hero.props.length && Number.isFinite(shot.beatAnchorSec));
    }
    assert.equal(b.cameraKeys.filter((k) => k.type === 'PUNCH' && k.punchAmp > 0).length, 1);
  }
});

test('English line-only showcase validates and passes real camera/sync/Chromium layout for each authored aspect', async () => {
  for (const [name, aspect] of [
    ['storyboard.v3.json', '16:9'],
    ['storyboard.portrait.v3.json', '9:16'],
  ]) {
    const file = path.join(project, name),
      board = await read(file);
    assert.equal(board.aspect, aspect);
    assert.ok(board.lyrics.length && board.lyrics.every((l) => !l.words?.length));
    const a = [...args, '--storyboard', file];
    assert.equal((await execute(['validate', ...a])).passed, true);
    const result = await execute(['lint', ...a, '--only', 'camera,sync,layout', '--aspects', aspect]);
    for (const gate of ['camera', 'sync', 'layout'])
      assert.equal(result.checks[gate].passed, true, JSON.stringify(result.checks[gate]));
    assert.ok(result.checks.layout.stats[aspect].withLyrics > 0);
  }
});

test('external sample binds all English lyric IDs; omitted word remains visibly unresolved', async (t) => {
  const dir = await temp(t),
    file = path.join(project, 'storyboard.v3.json'),
    before = await fs.readFile(file),
    board = JSON.parse(before),
    out = path.join(dir, 'alignment.v1.json');
  const doc = await execute([
    'align',
    '--audio',
    path.join(project, board.audio.path),
    '--lyrics',
    path.join(project, 'lyrics.lrc'),
    '--from',
    path.join(project, 'alignment-provider-sample.json'),
    '--duration',
    String(board.range.endSec - board.range.startSec),
    '--out',
    out,
  ]);
  assert.deepEqual(
    doc.lines.map((l) => l.id),
    board.lyrics.map((l) => l.id),
  );
  assert.equal(doc.unresolved.length, 1);
  const u = doc.unresolved[0];
  assert.equal(u.lineId, board.lyrics[2].id);
  assert.match(u.text, /^night\W*$/i);
  assert.equal(u.startSec, null);
  assert.equal(u.endSec, null);
  assert.deepEqual(
    doc.lines.map((l) => l.granularity),
    ['word', 'word', 'partial', 'word'],
  );
  const dry = await execute(['align', '--apply', ...args, '--input', out]);
  assert.equal(dry.applied, false);
  assert.deepEqual(dry.lineLevel, [u.lineId]);
  assert.deepEqual(await fs.readFile(file), before);
});

test('render a real four-second clip: measured sound within one frame/one LU, rhythm and audible review proxy', async (t) => {
  const dir = await temp(t),
    video = path.join(dir, 'clip.mp4'),
    reviewDir = path.join(dir, 'review'),
    board = await read(path.join(project, 'storyboard.v3.json'));
  const render = await execute([
    'render',
    ...args,
    '--clip',
    '0:4',
    '--workers',
    '1',
    '--cache-dir',
    path.join(dir, 'cache'),
    '--out',
    video,
  ]);
  assert.ok(Number.isFinite(render.sound.deltaLu) && Math.abs(render.sound.deltaLu) <= 1);
  assert.equal(render.sound.offset.status, 'measured');
  assert.ok(Math.abs(render.sound.offset.offsetSec) <= 1 / board.fps);
  const gates = await execute(['lint', ...args, '--only', 'rhythm,sync', '--video', video]);
  assert.equal(gates.passed, true, JSON.stringify(gates.checks));
  const review = await execute(['review', '--video', video, '--out-dir', reviewDir, '--every', '2']);
  assert.equal(review.audio, true);
  assert.ok(review.bytes > 0 && review.bytes <= review.maxBytes && review.contactSheets.length);
  const level = await measureLoudness(path.join(reviewDir, review.proxy));
  assert.ok(Number.isFinite(level.integratedLufs) && level.truePeakDbtp > -80);
});
