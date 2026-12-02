import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { cli, makeFixture } from './fixture.mjs';
import { commandDescriptors } from '../../skills/versecut/core/cli.mjs';
import { assertPublic, shaFile, writeJson } from '../../skills/versecut/core/utils/io.mjs';
import { assert709, decodeMono, ffmpeg, probe } from '../../skills/versecut/core/utils/media.mjs';
import { importLyrics } from '../../skills/versecut/core/audio/lyrics-parser.mjs';
import { loadProject, projectReviewContext } from '../../skills/versecut/core/render/project.mjs';
const repo = fileURLToPath(new URL('../../', import.meta.url)),
  run = promisify(execFile);
const json = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));
async function node(script, ...args) {
  try {
    return JSON.parse(
      (await run(process.execPath, [script, ...args], { cwd: repo, windowsHide: true })).stdout,
    );
  } catch (e) {
    throw new Error(
      e.stdout ? JSON.stringify(assertPublic(JSON.parse(e.stdout))) : 'Test CLI subprocess failed',
    );
  }
}

test('real npm offline tarball install exercises both shims and doctor', async () => {
  const r = await node('scripts/verify-npm-pack.mjs', '--install-check', '--json');
  assert.equal(r.installed, true);
  assert.ok(r.passed && r.size > 0 && r.size <= 9_000_000);
});

test('four manifests reference one versioned skill; publish requires dispatch confirmation or release', async () => {
  const pkg = await json(path.join(repo, 'package.json'));
  for (const file of [
    '.claude-plugin/plugin.json',
    '.codex-plugin/plugin.json',
    '.cursor-plugin/plugin.json',
    'gemini-extension.json',
  ]) {
    const manifest = assertPublic(await json(path.join(repo, file)));
    assert.equal(manifest.version, pkg.version);
    assert.deepEqual(manifest.skills, ['./skills/versecut']);
    assert.ok((await fs.lstat(path.join(repo, manifest.skills[0], 'SKILL.md'))).isFile());
  }
  const y = await fs.readFile(path.join(repo, '.github/workflows/publish-npm.yml'), 'utf8');
  const events = y.split(/^on:\s*\n/m)[1].split(/^\S/m)[0];
  assert.deepEqual(
    [...events.matchAll(/^  ([\w-]+):/gm)].map((m) => m[1]),
    ['workflow_dispatch', 'release'],
  );
  for (const required of [
    'types: [published]',
    'required: true',
    "inputs.confirm == 'publish'",
    'environment: npm-release',
    'id-token: write',
    'contents: read',
    'npm test',
    'npm run verify:npm-pack -- --install-check',
    'npm run audit:release',
    'npm publish --provenance --access public',
  ])
    assert.ok(y.includes(required), required);
  assert.ok(y.indexOf('npm publish') > y.indexOf('npm run audit:release'));
});

test('portable edit kit: real clean frames, isolated stems, clip-local shot and subtitle clocks', async (t) => {
  const f = await makeFixture({ stage: false });
  t.after(f.cleanup);
  const out = path.join(f.parent, 'kit'),
    moved = path.join(f.parent, '搬运 new name'),
    cache = path.join(f.parent, 'cache');
  const args = [
    '--project',
    f.projectRoot,
    '--clip',
    '0:2',
    '--workers',
    '1',
    '--short-side',
    '240',
    '--cache-dir',
    cache,
    '--json',
  ];
  const kit = await node(cli, 'export', '--format', 'edit-kit', '--out-dir', out, '--foley', ...args);
  assert.equal(kit.schemaVersion, 1);
  assert.equal(kit.format, 'edit-kit');
  assert.ok(kit.spec.cleanVideo && kit.spec.foleyStemIncluded);
  assert.equal(kit.project.audioSha256, await shaFile(f.audio));
  assert.equal(kit.project.beatsSha256, await shaFile(path.join(f.projectRoot, 'beat-events.v3.json')));
  assert.equal(
    kit.project.storyboardSha256,
    await shaFile(path.join(f.projectRoot, kit.project.storyboardFile)),
  );
  await fs.rename(out, moved);
  const at = (n) => path.join(moved, n);
  assert.deepEqual(await fs.readdir(moved).then((x) => x.sort()), [
    'audio-foley-stem.wav',
    'audio-vocal-dry.wav',
    'manifest.v1.json',
    'shot-sheet.csv',
    'shot-sheet.json',
    'subtitles.srt',
    'video-clean.mp4',
  ]);
  assert.deepEqual(assertPublic(await json(at('manifest.v1.json'))), kit);
  for (const v of Object.values(kit.files)) {
    assert.equal(path.basename(v.path), v.path);
    assert.equal(await shaFile(at(v.path)), v.sha256);
    assert.equal((await fs.stat(at(v.path))).size, v.bytes);
    const data = await fs.readFile(at(v.path));
    assert.ok(![f.parent, repo].some((local) => data.includes(Buffer.from(local))));
  }
  const video = at(kit.files.videoClean.path),
    media = await probe(video);
  assert709(media.video, 24);
  assert.equal(media.video.codec_name, 'h264');
  assert.ok(!media.audio);
  const dry = at(kit.files.audioVocalDry.path),
    fx = at(kit.files.audioFoleyStem.path);
  for (const name of [dry, fx])
    assert.ok(Math.abs((await probe(name)).durationSec - media.durationSec) <= 1 / kit.spec.fps);
  const source = await decodeMono(f.audio, { start: f.board.audio.sourceOffsetSec, duration: 2 }),
    dryPcm = await decodeMono(dry);
  assert.deepEqual(dryPcm, source); // PCM agreement, not just identical duration.
  const bus = await decodeMono(fx, { rate: 48000 });
  assert.ok(bus.some((v) => Math.abs(v) > 0.0001));
  assert.ok(bus.slice(0, 18000).every((v) => v === 0));
  assert.ok(source.slice(0, 6000).some((v) => Math.abs(v) > 0.01));
  const subtitles = (await importLyrics(at(kit.files.subtitlesSrt.path))).lyrics;
  assert.deepEqual(
    subtitles.map((l) => [l.startSec, l.endSec, l.text]),
    [
      [0, 1, 'Ah'],
      [1, 2, 'Oh'],
    ],
  );
  const shots = await json(at('shot-sheet.json'));
  assert.deepEqual(
    shots.map((s) => [s.startSec, s.endSec, s.plainMeaning]),
    [
      [0, 1, 'The door opens'],
      [1, 2, 'Light comes in'],
    ],
  );
  assert.equal(shots[0].startTC, '00:00:00,000');
  assert.equal(shots[1].endTC, '00:00:02,000');
  const burned = path.join(f.parent, 'picture.mp4');
  const report = await node(cli, 'render', '--picture-only', '--out', burned, ...args);
  assert.ok(report.renderedChunks > 0, 'subtitle modes must not share chunk cache');
  const pixels = async (v) =>
    (
      await ffmpeg([
        '-loglevel',
        'error',
        '-ss',
        '0.5',
        '-i',
        v,
        '-frames:v',
        '1',
        '-pix_fmt',
        'rgb24',
        '-f',
        'rawvideo',
        'pipe:1',
      ])
    ).stdout;
  assert.equal((await pixels(video)).equals(await pixels(burned)), false);
  const slice = path.join(f.parent, 'slice');
  await fs.mkdir(slice);
  const sliceKit = await node(
    cli,
    'export',
    '--format',
    'edit-kit',
    '--out-dir',
    slice,
    ...args,
    '--clip',
    '0.5:1.5',
  );
  assert.equal(sliceKit.files.audioFoleyStem, null);
  assert.equal(sliceKit.spec.foleyStemIncluded, false);
  assert.ok(!(await fs.readdir(slice)).includes('audio-foley-stem.wav'));
  assert.deepEqual(
    (await importLyrics(path.join(slice, 'subtitles.srt'))).lyrics.map((l) => [l.startSec, l.endSec]),
    [
      [0, 0.5],
      [0.5, 1],
    ],
  );
  assert.equal(sliceKit.spec.sourceOffsetSec, f.board.audio.sourceOffsetSec + 0.5);
  for (const dest of [moved, f.projectRoot, f.audio])
    await assert.rejects(node(cli, 'export', '--format', 'edit-kit', '--out-dir', dest, ...args));
});

test('stdio session: live JSON tools, workspace guards and no stdout chatter', async (t) => {
  const f = await makeFixture({ stage: false });
  t.after(f.cleanup);
  const root = path.basename(f.projectRoot);
  await writeJson(path.join(f.projectRoot, 'plan.json'), {
    ...(await projectReviewContext(await loadProject(f))),
    createdAt: new Date().toISOString(),
    notes: [],
  });
  const boardSha = await shaFile(path.join(f.projectRoot, 'storyboard.v3.json'));
  await writeJson(path.join(f.projectRoot, 'timings.json'), {
    words: [{ text: 'Ah', start: 0.65, end: 1.65 }],
  });
  const align = { project: root, audio: root + '/' + f.board.audio.path, from: root + '/timings.json' };
  const outside = path.dirname(f.parent);
  await fs.symlink(
    outside,
    path.join(f.parent, 'outside-link'),
    process.platform === 'win32' ? 'junction' : 'dir',
  );
  const child = spawn(process.execPath, ['adapters/mcp/server.mjs', '--workspace', f.parent], {
    cwd: repo,
    windowsHide: true,
    stdio: 'pipe',
  });
  t.after(() => {
    if (child.exitCode == null) child.kill();
  });
  let output = '',
    diagnostic = '';
  child.stdout.setEncoding('utf8').on('data', (s) => (output += s));
  child.stderr.setEncoding('utf8').on('data', (s) => (diagnostic += s));
  const done = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', resolve);
  });
  const request = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });
  const tool = (id, name, args) => request(id, 'tools/call', { name: 'versecut_' + name, arguments: args });
  const messages = [
    request(1, 'initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'test', version: '1' },
    }),
    request(undefined, 'notifications/initialized'),
    request(2, 'ping'),
    request(3, 'tools/list'),
    tool(4, 'doctor', { project: root }),
    tool(5, 'validate', { project: root }),
    tool(6, 'review_plan_check', { project: root, input: root + '/plan.json' }),
    tool(7, 'validate', { project: '../escape' }),
    tool(8, 'validate', { project: outside }),
    tool(9, 'validate', { project: 'outside-link' }),
    tool(10, 'align_normalize', { apply: true, audio: 'unused', from: 'unused' }),
    tool(11, 'export_edit_kit', { project: root, 'out-dir': root }),
    tool(12, 'align_normalize', align),
    tool(13, 'align_normalize', align),
    tool(14, 'lint_preflight', { project: root }),
    tool(15, 'export_edit_kit', {
      project: root,
      'out-dir': 'delivered',
      clip: '0:0.25',
      workers: 1,
      'short-side': 120,
      foley: true,
    }),
  ];
  child.stdin.end(messages.map((m) => JSON.stringify(m)).join('\n') + '\n');
  assert.equal(await done, 0);
  assert.ok(!diagnostic.includes(f.parent));
  const replies = output
    .trimEnd()
    .split('\n')
    .map((l) => assertPublic(JSON.parse(l)));
  assert.deepEqual(
    replies.map((r) => r.id),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  );
  assert.ok(replies.every((r) => r.jsonrpc === '2.0'));
  assert.equal(replies[0].result.protocolVersion, '2025-06-18');
  assert.deepEqual(
    replies[2].result.tools.map((t) => t.name),
    commandDescriptors.map((d) => d.name),
  );
  assert.equal(replies[2].result.tools.length, 6);
  for (const r of replies.slice(3, 6)) {
    assert.equal(r.result.isError, false);
    assert.equal(JSON.parse(r.result.content[0].text).passed, true);
  }
  for (const r of replies.slice(6, 11)) assert.equal(r.result.isError, true);
  assert.equal(replies[11].result.isError, false);
  assert.equal((await json(path.join(f.projectRoot, 'alignment.v1.json'))).schemaVersion, 1);
  assert.equal(replies[12].result.isError, true, 'alignment candidate must not be overwritten');
  assert.equal(await shaFile(path.join(f.projectRoot, 'storyboard.v3.json')), boardSha);
  assert.deepEqual(Object.keys(JSON.parse(replies[13].result.content[0].text).checks), [
    'camera',
    'sync',
    'layout',
  ]);
  assert.equal(replies[14].result.isError, false);
  const delivered = await json(path.join(f.parent, 'delivered', 'manifest.v1.json'));
  assert.equal(delivered.files.audioFoleyStem, null, 'no foley event in requested range');
});
