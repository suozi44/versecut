import test from 'node:test';
import assert from 'node:assert/strict';
import { story, emptyBeats } from './fixture.mjs';
import { lintCamera } from '../../skills/versecut/core/gates/camera-lint.mjs';
import { lintSync } from '../../skills/versecut/core/gates/sync-lint.mjs';
import { lintLayoutAudit, layoutFrames } from '../../skills/versecut/core/gates/layout-lint.mjs';
import { boardForAspect } from '../../skills/versecut/core/render/project.mjs';
import { frameRange } from '../../skills/versecut/core/render/chunk-renderer.mjs';
import { assert709 } from '../../skills/versecut/core/utils/media.mjs';

test('Unclamped coverage, rotZ, repeated PUNCH, amplitude, and 8s dead camera each fail independently', () => {
  const s = story();
  assert.equal(lintCamera(s).passed, true);
  for (const [keys, re] of [
    [[{ t: 5, rotZ: 0.001 }], /rotZ/],
    [[{ t: 5, type: 'PUNCH', punchAmp: 0.061 }], /amplitude/],
    [
      [
        { t: 5, type: 'PUNCH' },
        { t: 5.5, type: 'PUNCH' },
      ],
      /spacing/,
    ],
    [[0, 5, 10, 15].map((t) => ({ t, type: 'PUNCH' })), /budget/],
    [
      [
        { t: 5, x: 0 },
        { t: 6, x: 200, ease: 'linear' },
        { t: 7, x: 0, ease: 'linear' },
      ],
      /coverage/i,
    ],
  ])
    assert.match(lintCamera({ ...s, cameraKeys: keys }).errors.join(), re);
  assert.match(
    lintCamera({ ...s, cameraKeys: [], shots: [{ id: 'long', startSec: 0, endSec: 8.5 }] }).errors.join(),
    /Dead camera/,
  );
});
test('sync follows vocal entry before beats, ignores theoretical points in silence, refuses wrong binding and offsets', () => {
  const s = story(),
    b = emptyBeats(s);
  assert.equal(lintSync(s, b).passed, true);
  assert.equal(
    lintSync(s, b, { offset: { status: 'unmeasurable', reason: 'silent reference' } }).passed,
    true,
  );
  assert.throws(() => lintSync(s, { ...b, sourceOffsetSec: 0 }));
  b.observed.dropHits = [0.4];
  assert.match(lintSync(s, b).errors.join(), /Uncovered/);
  s.shots[0].beatAnchorSec = 5.4;
  assert.match(lintSync(s, b).errors.join(), /Uncovered/);
  b.observed.dropHits = [];
  b.observed.downbeats = [0.4];
  assert.equal(lintSync(s, b).passed, true);
  s.shots[1].startSec += 0.4;
  assert.match(lintSync(s, b).errors.join(), /Vocal entry/);
  assert.match(lintSync(s, b, { offset: { status: 'measured', offsetSec: 0.1 } }).errors.join(), /AAC/);
});
test('layout uses DOM-only evidence; white props/empty lyrics cannot create a hit, transparent text excluded; both aspect policies', () => {
  for (const [aspect, w, h] of [
    ['16:9', 1920, 1080],
    ['9:16', 1080, 1920],
  ]) {
    const base = {
      viewport: { width: w, height: h },
      safeZone: { left: 0, top: 0, right: w, bottom: h },
      heroes: [{ id: 'face', rect: { x: w * 0.32, y: h * 0.3, w: 100, h: 90 }, opacity: 1 }],
      lyrics: [],
    };
    assert.equal(lintLayoutAudit(base, aspect).passed, true);
    const l = {
      id: 'a',
      tier: 'l1',
      fontSizePx: h * 0.06,
      opacity: 1,
      rect: { x: w * 0.2, y: h * 0.67, w: w * 0.5, h: h * 0.07 },
    };
    const gate = (...lyrics) => lintLayoutAudit({ ...base, lyrics }, aspect);
    assert.equal(gate(l).passed, true);
    assert.match(gate(l, { ...l, id: 'b' }).errors.join(), /overlap/);
    assert.equal(gate(l, { ...l, opacity: 0.01 }).passed, true);
    assert.match(gate({ ...l, rect: { ...l.rect, y: h * 0.31 } }).errors.join(), /hero/);
    assert.match(gate({ ...l, rect: { ...l.rect, x: 1 } }).errors.join(), /safe zone/);
    assert.match(gate({ ...l, fontSizePx: 15 }).errors.join(), /5%/);
    assert.match(gate({ ...l, rect: {} }).errors.join(), /DOM bounds/);
  }
});
test('frame ranges are output-local, half-open and bounded; BT.709 three-tag check is strict', () => {
  assert.deepEqual(frameRange(30, 30, '1:2.5'), [30, 75]);
  assert.deepEqual(frameRange(30, 30, true), [0, 240]);
  assert.throws(() => frameRange(2, 30, '3:4'));
  assert.ok(layoutFrames(story(), 24, 12).includes(18));
  const v = { color_space: 'bt709', color_transfer: 'bt709', color_primaries: 'bt709', nb_frames: 30 };
  assert.doesNotThrow(() => assert709(v, 30));
  for (const k of ['color_space', 'color_transfer', 'color_primaries'])
    assert.throws(() => assert709({ ...v, [k]: 'unknown' }));
  assert.throws(() => assert709(v, 29));
});

test('portrait adaptation preserves normalized camera coordinates and never mutates the source', () => {
  const board = story(),
    vertical = boardForAspect(board, '9:16');
  assert.equal(vertical.aspect, '9:16');
  assert.equal(vertical.cameraKeys.length, board.cameraKeys.length);
  assert.equal(lintCamera(vertical).passed, true);
  assert.equal(board.cameraKeys[0].x, 943);
  assert.equal(boardForAspect(board, '16:9'), board);
});

test('only strong anchors, visible reveals and physically effective PUNCH evidence pass', () => {
  const s = story(),
    b = emptyBeats(s);
  b.observed.downbeats = [0, 1];
  b.observed.onsets = [{ tSec: 0.5 }];
  s.shots[0].beatAnchorSec = 5.5;
  let r = lintSync(s, b);
  assert.equal(r.passed, false);
  assert.equal(r.stats.anchors[0].errorMs, 500);
  s.shots[0].beatAnchorSec = null;
  b.observed.downbeats = [];
  b.observed.dropHits = [0.5];
  s.shots[0].actions = [{ atSec: 5.5 }];
  assert.match(lintSync(s, b).errors.join(), /Uncovered/);
  s.cameraKeys.splice(1, 0, { t: 5.5, type: 'PUNCH', z: 1.1, punchAmp: 0 });
  assert.match(lintSync(s, b).errors.join(), /Uncovered/);
  s.cameraKeys[1].punchAmp = 0.025;
  assert.ok(lintSync(s, b).stats.punchEvidence[0].displacementPx >= 1);
  assert.equal(lintSync(s, b).passed, true);
  s.lyrics[1].startSec = 6.5;
  s.shots[1].actions = [{ atSec: 6.5 }];
  assert.match(lintSync(s, b).errors.join(), /Vocal entry/);
  b.observed.strongOnsets = Array.from({ length: 20 }, (_, i) => i / 10);
  assert.match(lintSync(s, b).warnings.join(), /Dense/);
});
test('carrier outer bounds, including near-transparent heroes and cut without phantom velocity', () => {
  const a = {
    viewport: { width: 1920, height: 1080 },
    safeZone: { x: 0, y: 0, w: 1920, h: 1080 },
    lyrics: [],
    lyricBoxes: [{ id: 'b', opacity: 1, rect: { x: 1000, y: 450, w: 120, h: 75 } }],
    heroes: [{ id: 'h', opacity: 0.049, rect: { x: 1025, y: 460, w: 50, h: 50 } }],
  };
  assert.equal(lintLayoutAudit(a, '16:9').passed, true);
  a.heroes[0].opacity = 0.051;
  assert.match(lintLayoutAudit(a, '16:9').errors.join(), /Carrier covers hero/);
  a.lyricBoxes[0].rect.x = 0;
  assert.match(lintLayoutAudit(a, '16:9').errors.join(), /safe zone/);
  const s = story();
  s.cameraKeys = [
    { t: 5, x: 850, z: 1.5 },
    { t: 6, x: 1100, z: 1.5, cut: true },
  ];
  assert.equal(lintCamera(s).passed, true);
  s.cameraKeys[0].x = -300;
  assert.ok(lintCamera(s).stats.worst.gapPx > 1);
});
