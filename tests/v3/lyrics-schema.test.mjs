import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseLyrics } from '../../skills/versecut/core/audio/lyrics-parser.mjs';
import {
  validateStoryboard,
  STYLE_IDS,
  TRANSITION_TYPES,
  assertBinding,
} from '../../skills/versecut/core/schema/validate-storyboard.mjs';
import {
  readJsonSafe,
  projectFile,
  portable,
  assertPublic,
  writeJson,
} from '../../skills/versecut/core/utils/io.mjs';
import { story, emptyBeats } from './fixture.mjs';

test('LRC: positive offset advances line AND words, trailing tag sets explicit end, repeated timestamps transpose words', () => {
  const text =
    '[ar:歌者]\n[ar:合唱]\n[offset:+250]\n[00:01.25][00:03.25]<00:01.25>开 <00:01.75>门<00:02.25>\n[00:05.25]  你好';
  const doc = parseLyrics('\uFEFF' + text);
  assert.equal(doc.sourceText, text);
  assert.deepEqual(
    doc.metadata.tags.map((t) => t.value),
    ['歌者', '合唱', '+250'],
  );
  assert.deepEqual(
    doc.lyrics.map((l) => [l.startSec, l.endSec]),
    [
      [1, 2],
      [3, 4],
      [5, null],
    ],
  );
  assert.deepEqual(doc.lyrics[1].words, [
    { text: '开 ', startSec: 3, endSec: 3.5 },
    { text: '门', startSec: 3.5, endSec: 4 },
  ]);
  assert.equal(doc.lyrics[2].text, '  你好');
  assert.ok(!('words' in doc.lyrics[2]));
});
test('negative LRC offset delays line, unaligned and unknown ends never invented', () => {
  const d = parseLyrics('[offset:-120]\n[00:00.000]Hello\n[00:00.98]Again');
  assert.equal(d.lyrics[0].startSec, 0.12);
  assert.equal(d.lyrics[1].endSec, null);
  assert.equal(d.lyrics[0].words, undefined);
  assert.throws(() => parseLyrics('[offset:oops]\n[00:01]hi'));
});
test('VTT/SRT retain cue identifier, settings, metadata, markup and actual word boundaries', () => {
  const raw =
    'WEBVTT\nKind: lyrics\n\nNOTE singer\nnotes\n\nc1\n00:00:01.000 --> 00:00:02.500 align:start\n<i>Hello</i> <00:00:01.800>world';
  const d = parseLyrics(raw, { format: 'vtt' });
  assert.equal(d.sourceText, raw);
  assert.ok(d.metadata.blocks.some((b) => b.startsWith('NOTE')));
  const l = d.lyrics[0];
  assert.equal(l.cueId, 'c1');
  assert.equal(l.settings, 'align:start');
  assert.equal(l.text, 'Hello world');
  assert.deepEqual(l.words, [
    { text: 'Hello ', startSec: 1, endSec: 1.8 },
    { text: 'world', startSec: 1.8, endSec: 2.5 },
  ]);
  const s = parseLyrics('17\r\n00:00:02,010 --> 00:00:03,200\r\n多行\r\n唱词\r\n', { format: 'srt' })
    .lyrics[0];
  assert.deepEqual(
    [s.cueId, s.startSec, s.endSec, s.text, s.words],
    ['17', 2.01, 3.2, '多行\n唱词', undefined],
  );
});
test('JSON round trips unknown metadata, word objects, allowSceneSplit; rejects false word alignment', () => {
  const d = {
    schemaVersion: 3,
    meta: { credits: ['作者'] },
    lyrics: [
      {
        ...story().lyrics[0],
        allowSceneSplit: true,
        words: [{ text: 'Ah', startSec: 5, endSec: 6, confidence: 0.9 }],
        arbitrary: { k: 'v' },
      },
    ],
  };
  assert.deepEqual(parseLyrics('\uFEFF' + JSON.stringify(d), { format: 'json' }), d);
  d.lyrics[0].words[0].text = 'Wrong';
  assert.throws(() => parseLyrics(d), /reassemble/);
});
test('JSON tokens without explicit space characters preserve the authored text and all tokens', () => {
  const doc = {
    lyrics: [
      {
        id: 'x',
        startSec: 0,
        endSec: 1,
        text: 'Come home',
        words: [
          { text: 'Come', startSec: 0, endSec: 0.5 },
          { text: 'home', startSec: 0.5, endSec: 1 },
        ],
      },
    ],
  };
  assert.deepEqual(parseLyrics(doc), doc);
});
test('source hash, both offsets, range, lyric intent, action, style and shot continuity fail closed', () => {
  const s = story(),
    b = emptyBeats(s);
  assert.equal(validateStoryboard(s, b).passed, true);
  for (const change of [
    (s) => {
      s.lyrics[0].plainMeaning = ' ';
    },
    (s) => {
      s.lyrics[0].emotion = '';
    },
    (s) => {
      s.shots[0].hero.action = '';
    },
    (s) => {
      s.lyrics[1].startSec = 5.5;
    },
    (s) => {
      s.shots[0].endSec = 5.9;
    },
    (s) => {
      s.shots[1].lyricIds = ['missing'];
    },
    (s) => {
      s.style.styleId = 'unknown';
    },
    (s) => {
      s.audio.sourceOffsetSec = 3;
    },
    (s) => {
      s.audio.path = '../song.wav';
    },
    (s) => {
      s.lyrics = [];
    },
  ]) {
    const bad = structuredClone(s);
    change(bad);
    assert.throws(() => validateStoryboard(bad, b));
  }
  for (const change of [
    (b) => (b.audioSha256 = 'f'.repeat(64)),
    (b) => (b.sourceOffsetSec += 0.1),
    (b) => (b.clipDurationSec += 0.1),
    (b) => delete b.observed,
    (b) => (b.observed.downbeats = [2.5]),
    (b) => (b.observed.quietAccents = [0.1, 0.1]),
  ]) {
    const bad = structuredClone(b);
    change(bad);
    assert.throws(() => assertBinding(s, bad));
  }
});
test('a quiet shot may explicitly omit an anchor with null, not a fabricated or out-of-range value', () => {
  const board = story();
  const shot = board.shots[0];
  shot.beatAnchorSec = null;
  assert.equal(validateStoryboard(board, emptyBeats(board)).passed, true);
  for (const value of [false, '', '5.1', shot.endSec, shot.startSec - 0.1]) {
    shot.beatAnchorSec = value;
    assert.throws(() => validateStoryboard(board, emptyBeats(board)), /beatAnchorSec/);
  }
});
test('only explicitly allowed mid-lyric cuts pass', () => {
  const s = story();
  s.shots.splice(1, 0, { ...s.shots[0], id: 'insert', startSec: 5.5, endSec: 6 });
  s.shots[0].endSec = 5.5;
  assert.throws(() => validateStoryboard(s), /split/);
  s.lyrics[0].allowSceneSplit = true;
  assert.equal(validateStoryboard(s).passed, true);
});
test('UTF-8 BOM, Unicode paths, realpath link confinement, private sidecar protection', async (t) => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'mv io '));
  t.after(() => fs.rm(temp, { recursive: true, force: true }));
  const root = path.join(temp, '项目 a');
  await fs.mkdir(root);
  const f = path.join(root, '字.json');
  await fs.writeFile(f, '\uFEFF{"a":2}');
  assert.equal((await readJsonSafe(f)).a, 2);
  assert.equal(await projectFile(root, '字.json'), await fs.realpath(f));
  assert.throws(() => portable('..\\escape'));
  assert.throws(() => portable(path.resolve(f)));
  assert.throws(() => assertPublic({ nested: [path.resolve(f)] }));
  await assert.rejects(writeJson(path.join(root, 'side.json'), { path: path.resolve(f) }));
  await fs.symlink(temp, path.join(root, 'outside'), process.platform === 'win32' ? 'junction' : 'dir');
  await fs.writeFile(path.join(temp, 'sibling'), 'x');
  await assert.rejects(projectFile(root, 'outside/sibling'), /escapes/);
});

test('schema tracks the production registry and all fourteen transition implementations; optional shot IDs and custom scenes fail closed', async () => {
  const { STYLE_IDS: liveStyles } = await import('../../skills/versecut/styles/index.mjs');
  const { SUPPORTED_TRANSITIONS } = await import('../../skills/versecut/runtime/transitions.mjs');
  assert.deepEqual(STYLE_IDS, liveStyles);
  assert.equal(STYLE_IDS.length, 11);
  assert.deepEqual(TRANSITION_TYPES, SUPPORTED_TRANSITIONS);
  assert.equal(TRANSITION_TYPES.length, 14);
  const s = story(),
    sh = s.shots[0];
  for (const id of liveStyles) {
    sh.styleId = id;
    validateStoryboard(s);
  }
  for (const id of ['', null, 0, 'unknown']) {
    sh.styleId = id;
    assert.throws(() => validateStoryboard(s), /styleId/);
  }
  delete sh.styleId;
  s.customSceneModule = 'custom-scenes/adapter.mjs';
  sh.customScene = 'M01';
  validateStoryboard(s);
  for (const mod of ['../escape.mjs', 'evil.mjs', 'custom-scenes/bad.js', '']) {
    s.customSceneModule = mod;
    assert.throws(() => validateStoryboard(s));
  }
  delete s.customSceneModule;
  for (const cs of ['', null, 0]) {
    sh.customScene = cs;
    assert.throws(() => validateStoryboard(s), /customScene/);
  }
  delete sh.customScene;
  for (const type of TRANSITION_TYPES) {
    sh.transitionOut = { type, durSec: type === 'cut' ? 0 : 0.6 };
    validateStoryboard(s);
  }
  for (const tr of [
    null,
    { type: 'typo', durSec: 0.5 },
    { type: 'mist', durSec: -1 },
    { type: 'mist', durSec: 9 },
  ]) {
    sh.transitionOut = tr;
    assert.throws(() => validateStoryboard(s), /transition/);
  }
});

test('offset-adjusted empty LRC timestamps split actual silence; dirty text and encodings preserve source', () => {
  const source =
    '[offset:250]\n[00:01:50]<font color="red">词</font>{\\an8}\n[00:02:50]\n[00:04:00]Next\n[00:04:50]';
  for (const [encoding, bytes] of [
    ['utf-8', Buffer.from(source)],
    ['utf-16le', Buffer.concat([Buffer.from([255, 254]), Buffer.from(source, 'utf16le')])],
  ]) {
    const d = parseLyrics(bytes);
    assert.equal(d.metadata.encoding, encoding);
    assert.equal(d.sourceText, source);
    assert.deepEqual(d.metadata.endMarkers, [2.25, 4.25]);
    assert.equal(d.lyrics[0].text, '词');
    assert.deepEqual(
      d.lyrics.map((l) => [l.startSec, l.endSec]),
      [
        [1.25, 2.25],
        [3.75, 4.25],
      ],
    );
  }
  const w = parseLyrics('[00:01:00]<00:01:00>A<00:01:50>B<00:02:00>');
  assert.deepEqual(
    w.lyrics[0].words.map((x) => x.endSec),
    [1.5, 2],
  );
  const gb = parseLyrics(Buffer.concat([Buffer.from('[00:01]'), Buffer.from('b8e8b4ca', 'hex')]));
  assert.equal(gb.lyrics[0].text, '歌词');
  assert.equal(gb.metadata.encoding, 'gb18030');
  assert.throws(() => parseLyrics('[offset:250]\n[00:00.1]\n[00:01]line'), /negative/);
  assert.throws(() => parseLyrics(Buffer.from([0xff, 0xfe, 0x70])), /decode/);
});
test('schema enforces camera, safe-zone text, transition alignment and sorted black intervals', () => {
  for (const [key, bad] of [
    ['z', 0.99],
    ['z', 2.26],
    ['punchAmp', 0.061],
    ['punchDur', 0.81],
    ['punchDur', 0.17],
    ['motionType', 'SNAP'],
  ]) {
    const b = story();
    b.cameraKeys[0][key] = bad;
    assert.throws(() => validateStoryboard(b));
  }
  const b = story();
  b.intentionalBlack = [{ startSec: 0, endSec: 0.2 }];
  assert.doesNotThrow(() => validateStoryboard(b));
  b.intentionalBlack = [
    { startSec: 0, endSec: 0.2 },
    { startSec: 0.19, endSec: 0.3 },
  ];
  assert.throws(() => validateStoryboard(b), /intentionalBlack/);
  delete b.intentionalBlack;
  b.shots[1].transitionOut = { type: 'mist', durSec: 0.3 };
  assert.throws(() => validateStoryboard(b), /last/);
  delete b.shots[1].transitionOut;
  b.shots[0].transitionOut = { type: 'mist', durSec: 0.61 };
  assert.throws(() => validateStoryboard(b), /duration/);
  b.shots[0].transitionOut = { type: 'mist', durSec: 0.5, align: 'off' };
  assert.throws(() => validateStoryboard(b), /transition/);
  delete b.shots[0].transitionOut;
  b.lyrics[0].text = '长'.repeat(500);
  assert.throws(() => validateStoryboard(b), /Lyric a does not fit/);
});
