import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { run } from '../../skills/versecut/core/utils/media.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const json = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));

test('published aliases and plugin manifests resolve to the same independently installable skill', async () => {
  const pkg = await json(path.join(repo, 'package.json'));
  const aliases = ['versecut', 'mv-cli'].map((name) => path.resolve(repo, pkg.bin[name]));
  assert.equal(aliases[0], aliases[1]);
  for (const manifest of ['.claude-plugin', '.codex-plugin']) {
    const plugin = await json(path.join(repo, manifest, 'plugin.json'));
    const roots = plugin.skills.map((root) => path.resolve(repo, root));
    assert.deepEqual(roots, [path.dirname(path.dirname(aliases[0]))]);
    assert.equal(plugin.name, pkg.name);
    assert.equal(await fs.readFile(path.join(roots[0], 'LICENSE'), 'utf8'), await fs.readFile(path.join(repo, 'LICENSE'), 'utf8'));
  }
});

test('a copy containing only the skill runs its doctor, real showcase analysis, both boards and native stage', async (t) => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'versecut-install-'));
  t.after(() => fs.rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const install = path.join(temp, '词镜 copy');
  await fs.cp(path.join(repo, 'skills', 'versecut'), install, {
    recursive: true,
    filter: (src) => path.basename(src) !== '.mv-cache',
  });
  const demo = path.join(install, 'showcase', 'rainy-window-song');
  const cli = async (...args) => JSON.parse((await run(process.execPath,
    [path.join(install, 'core', 'cli.mjs'), ...args, '--json'], { cwd: temp })).stdout);
  assert.equal((await cli('doctor')).passed, true);
  const beats = path.join(temp, 'measured.json');
  const measured = await cli('analyze', '--project', demo, '--out', beats);
  const source = await json(path.join(demo, 'beat-events.v3.json'));
  assert.equal(measured.audioSha256, source.audioSha256);
  assert.deepEqual((await json(beats)).observed.dropHits, source.observed.dropHits);
  for (const name of ['storyboard.v3.json', 'storyboard.portrait.v3.json']) {
    const storyboard = path.join(demo, name);
    const args = ['--project', demo, '--storyboard', storyboard, '--beats', beats];
    assert.equal((await cli('validate', ...args)).passed, true);
    const lint = await cli('lint', ...args, '--only', 'camera,sync');
    assert.equal(lint.passed, true);
    assert.equal(lint.checks.camera.stats.punches, 1);
    assert.equal(lint.checks.sync.stats.dropHits, source.observed.dropHits.length);
  }
  const out = path.join(temp, 'stills');
  await cli('stills', '--project', demo, '--frames', '330', '--out-dir', out);
  const [frame] = (await fs.readdir(out)).filter((name) => name.endsWith('.png'));
  const png = await fs.readFile(path.join(out, frame));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1920, 1080]);
});
