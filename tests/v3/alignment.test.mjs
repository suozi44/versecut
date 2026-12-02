import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { cli, makeFixture, vocalFixture } from './fixture.mjs';
import { runLocalAdapter } from '../../skills/versecut/core/audio/alignment/local-adapter.mjs';
import { normalizeAlignment } from '../../skills/versecut/core/audio/alignment/normalize.mjs';

const json = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));
async function dir(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'versecut-align-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return root;
}
function call(args, code = 0) {
  const r = spawnSync(process.execPath, [cli, 'align', ...args, '--json'], {
    encoding: 'utf8',
    windowsHide: true,
  });
  assert.equal(r.status, code, r.stderr || r.stdout);
  return JSON.parse(r.stdout);
}
test('fixed onset benchmark works with empty PATH and disabled network clients', async (t) => {
  const root = await dir(t),
    guard = path.join(root, 'offline.cjs');
  await fs.writeFile(
    guard,
    `const deny=()=>{throw Error('Network forbidden')}; global.fetch=deny; for(const name of ['http','https']) require(name).request=require(name).get=deny; require('net').Socket.prototype.connect=deny; require('tls').connect=deny; require('module').syncBuiltinESMExports();`,
  );
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== 'path'));
  const entry = fileURLToPath(new URL('../../evals/alignment/run-benchmark.mjs', import.meta.url));
  const r = spawnSync(process.execPath, ['--require', guard, entry], {
    env: { ...env, PATH: '' },
    encoding: 'utf8',
    windowsHide: true,
  });
  assert.equal(r.status, 0, r.stderr);
  const stats = JSON.parse(r.stdout);
  assert.equal(stats.cases.length, 6);
  assert.ok(stats.matchedWords >= 10 && stats.p90OnsetErrorMs <= 120);
});

test('CLI normalizes Whisper, standard timings and enhanced LRC; an open final word stays open', async (t) => {
  const root = await dir(t),
    audio = path.join(root, 'song.wav'),
    lyrics = path.join(root, 'lines.vtt'),
    out = path.join(root, 'alignment.v1.json');
  await fs.writeFile(audio, vocalFixture());
  await fs.writeFile(lyrics, 'WEBVTT\n\n1\n00:00:00.650 --> 00:00:02.650\nNorth-bound now!\n');
  assert.match(call(['--help']).usage, /--confirm/);
  const words = [
    { word: ' NORTH', start: 0.7, end: 1, probability: 0.94 },
    { word: 'bound', start: 1, end: 1.2, probability: 0.86 },
    { word: 'now', start: 1.33, end: 2.4, probability: 0.8 },
  ];
  const sources = [
    ['whisper.json', JSON.stringify({ segments: [{ words }] })],
    [
      'standard.json',
      JSON.stringify({
        provider: 'manual',
        lines: [
          {
            text: 'North-bound now!',
            startSec: 0.65,
            endSec: 2.65,
            words: words.map((w) => ({
              text: w.word,
              startSec: w.start,
              endSec: w.end,
              score: w.probability,
            })),
          },
        ],
      }),
    ],
    ['enhanced.lrc', '[00:00.65]<00:00.70>north-<00:01.00>bound <00:01.33>now<00:02.40>'],
  ];
  for (const [name, content] of sources) {
    const from = path.join(root, name);
    await fs.writeFile(from, content);
    const doc = call([
      '--audio',
      audio,
      '--lyrics',
      lyrics,
      '--from',
      from,
      '--provider',
      'test',
      '--provider-version',
      '1.1',
      '--out',
      out,
    ]);
    assert.deepEqual(doc, await json(out));
    assert.equal(doc.status, 'needs-review');
    assert.match(doc.audio.sha256, /^[a-f0-9]{64}$/);
    assert.equal(doc.audio.durationSec, 3.5);
    assert.deepEqual(doc.provider, { name: 'test', version: '1.1', adapter: 'file' });
    assert.equal(doc.lines[0].granularity, 'word');
    assert.deepEqual(doc.unresolved, []);
    assert.equal(doc.lines[0].words[0].text, 'North-bound');
    assert.equal(doc.lines[0].words[0].startSec, 0.7);
    assert.equal(doc.lines[0].words[0].confidence, name.endsWith('.lrc') ? null : 0.86);
  }
  const lrc = path.join(root, 'enhanced.lrc');
  await fs.writeFile(lrc, '[00:00.65]<00:00.70>Go <00:01.40>now\n[00:02.65]');
  const doc = call(['--audio', audio, '--from', lrc, '--out', out]);
  assert.equal(doc.lines[0].granularity, 'partial');
  assert.deepEqual(doc.lines[0].words[1], {
    text: 'now',
    status: 'unmatched',
    confidence: null,
    startSec: null,
    endSec: null,
  });
  assert.equal(doc.unresolved[0].text, 'now');
});

test('standalone provider forms retain explicit CJK boundaries and never split one interval into two words', () => {
  const base = { audio: { sha256: 'a'.repeat(64), durationSec: 3, sourceOffsetSec: 0 }, clipDurationSec: 3 };
  const lrc = normalizeAlignment({
    ...base,
    format: 'lrc',
    input: '[00:00.00]<00:00.10>开<00:00.45>门<00:01.00>！<00:01.08>',
  });
  assert.deepEqual(
    lrc.lines[0].words.map((w) => [w.text, w.startSec, w.endSec]),
    [
      ['开', 0.1, 0.45],
      ['门', 0.45, 1],
      ['！', 1, 1.08],
    ],
  );
  const whisper = normalizeAlignment({
    ...base,
    input: {
      segments: [
        { id: 0, text: 'Hold on', start: 0, end: 2, words: [{ word: 'Hold on', start: 0.2, end: 1.5 }] },
      ],
    },
  });
  assert.equal(whisper.lines[0].granularity, 'line');
  assert.deepEqual(
    whisper.unresolved.map((w) => w.text),
    ['Hold', 'on'],
  );
  const cpp = normalizeAlignment({
    ...base,
    input: {
      transcription: [
        {
          text: ' Hold',
          offsets: { from: 0, to: 2000 },
          tokens: [
            { text: '[_BEG_]', offsets: { from: 0, to: 0 } },
            { text: ' Hold', offsets: { from: 200, to: 1500 }, p: 0.87 },
          ],
        },
      ],
    },
  });
  assert.equal(cpp.lines[0].words[0].startSec, 0.2);
  assert.equal(cpp.lines[0].words[0].endSec, 1.5);
  assert.equal(cpp.lines[0].words[0].confidence, 0.87);
});

test('invalid provider boundaries stay unresolved, never repaired by sorting or interpolation', () => {
  const doc = normalizeAlignment({
    input: {
      words: [
        { text: 'Fly', start: 0.4, end: 0.9 },
        { text: 'up', start: 0.35, end: 0.7 },
        { text: 'out', start: 1.8, end: 2.2 },
        { text: 'far', start: 1.9 },
      ],
    },
    lyrics: [{ text: 'Fly up out far', startSec: 0.2, endSec: 2 }],
    audio: { sha256: 'a'.repeat(64), sourceOffsetSec: 0, durationSec: 2 },
    clipDurationSec: 2,
  });
  assert.deepEqual(
    doc.unresolved.map((w) => w.text),
    ['up', 'out', 'far'],
  );
  assert.ok(
    doc.lines[0].words
      .slice(1)
      .every((w) => w.status === 'unmatched' && w.startSec === null && w.endSec === null),
  );
});

test('preflight is byte-read-only, confirmation maps clip-local to board clock; stale/tampered or invalid boards cannot be overwritten', async (t) => {
  const f = await makeFixture({ stage: false });
  t.after(f.cleanup);
  const root = f.projectRoot,
    boardFile = path.join(root, 'storyboard.v3.json'),
    lyrics = path.join(root, 'lines.json'),
    from = path.join(root, 'local.json'),
    out = path.join(root, 'alignment.v1.json');
  const base = await json(boardFile);
  delete base.lyrics[0].words;
  base.lyrics[1].text = 'Oh now';
  await fs.writeFile(boardFile, JSON.stringify(base));
  await fs.writeFile(
    lyrics,
    JSON.stringify({
      lyrics: [
        { id: 'a', text: 'Ah', startSec: 0.65, endSec: 1.65 },
        { id: 'o', text: 'Oh now', startSec: 1.65, endSec: 2.65 },
      ],
    }),
  );
  await fs.writeFile(
    from,
    JSON.stringify({
      timeBase: 'clip-local-seconds',
      words: [
        { word: 'Ah', start: 0.07, end: 0.85 },
        { word: 'Oh', start: 1.03, end: 1.65 },
      ],
    }),
  );
  const create = [
    '--audio',
    f.audio,
    '--lyrics',
    lyrics,
    '--from',
    from,
    '--source-offset',
    '.65',
    '--duration',
    '2',
    '--out',
  ];
  const doc = call([...create, out]),
    apply = ['--apply', '--project', root, '--input', out];
  let before = await fs.readFile(boardFile);
  call([...create, boardFile], 2);
  assert.deepEqual(await fs.readFile(boardFile), before);
  const report = call(apply, 1);
  assert.deepEqual(report, {
    applied: false,
    requiresConfirmation: true,
    upgraded: ['a'],
    lineLevel: ['o'],
    untouched: [],
  });
  assert.deepEqual(await fs.readFile(boardFile), before);
  for (const edit of [
    (d) => (d.audio.sha256 = '1'.repeat(64)),
    (d) => (d.clipDurationSec = 1.9),
    (d) => (d.lines[0].id = 'other'),
    (d) => (d.lines[0].startSec = 0.01),
    (d) => (d.lines[1].granularity = 'word'),
    (d) => (d.unresolved.length = 0),
    (d) => (d.lines[0].words[0].endSec = 9),
  ]) {
    const bad = structuredClone(doc);
    edit(bad);
    await fs.writeFile(out, JSON.stringify(bad));
    call([...apply, '--confirm'], 2);
    assert.deepEqual(await fs.readFile(boardFile), before);
  }
  await fs.writeFile(out, JSON.stringify(doc));
  call([...apply, '--confirm', '--out', boardFile], 2);
  assert.deepEqual(await fs.readFile(boardFile), before);
  assert.equal(call([...apply, '--confirm']).applied, true);
  const updated = await json(boardFile);
  assert.deepEqual(updated.lyrics[0].words, [{ text: 'Ah', startSec: 5.07, endSec: 5.85 }]);
  assert.ok(!('words' in updated.lyrics[1]));
  assert.deepEqual(updated.shots, base.shots);
  updated.shots = [];
  await fs.writeFile(boardFile, JSON.stringify(updated));
  before = await fs.readFile(boardFile);
  call([...apply, '--confirm'], 2);
  assert.deepEqual(await fs.readFile(boardFile), before);
  await fs.writeFile(boardFile, JSON.stringify(base));
  before = await fs.readFile(boardFile);
  await fs.appendFile(f.audio, 'drift');
  assert.match(call([...apply, '--confirm'], 2).error, /SHA-256/);
  assert.deepEqual(await fs.readFile(boardFile), before);
});

test('standalone local adapter preserves exit/stderr diagnosis, never substitutes empty results', async () => {
  await assert.rejects(runLocalAdapter({ command: 'versecut-no-such-local-executable' }), /ENOENT/);
  await assert.rejects(
    runLocalAdapter({
      command: process.execPath,
      args: ['-e', "console.error('missing local weights');process.exit(7)"],
    }),
    /7: missing local weights/,
  );
  await assert.rejects(
    runLocalAdapter({ command: process.execPath, args: ['-e', "console.log('not-json')"] }),
    /malformed JSON/,
  );
  const output = await runLocalAdapter({
    command: process.execPath,
    args: ['-e', `console.log(JSON.stringify({words:[{text:'Voice',start:0,end:1}]}))`],
  });
  assert.equal(output.words[0].text, 'Voice');
});
