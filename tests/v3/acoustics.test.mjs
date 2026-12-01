import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { analyzeSamples, extractBeatEvents } from '../../skills/versecut/core/audio/beat-events.mjs';
import { analyzeBgmHarmonyAt, encodeWav } from '../../skills/versecut/core/audio/dsp.mjs';
import {
  tailFade,
  placeCue,
  protectVocalBand,
  synthOrganic,
  isBannedPlasticSample,
  mixAudio,
} from '../../skills/versecut/core/audio/foley-mixer.mjs';
import { correlateOffset, measureAudioOffset } from '../../skills/versecut/core/audio/loudness-offset.mjs';
import { beatClick } from '../../skills/versecut/core/audio/beat-click.mjs';
import { decodeMono, probe, ffmpeg } from '../../skills/versecut/core/utils/media.mjs';
import { makeFixture } from './fixture.mjs';

test('digital silence: all observation classes empty, only explicitly requested grid may tick', () => {
  for (const bpm of [null, 120]) {
    const a = analyzeSamples(new Float32Array(48000), { bpm });
    for (const v of Object.values(a.observed)) assert.deepEqual(v, []);
    assert.equal(a.theoreticalGrid.beats.length, bpm ? 6 : 0);
    assert.equal(a.analysis.hopMs, 10);
  }
});
test('actual onsets land within two 10 ms hops, and an interior rest has zero detections', () => {
  const rate = 16000,
    x = new Float32Array(rate * 4);
  for (const at of [0.35, 0.85, 2.7, 3.2])
    for (let j = 0; j < rate * 0.17; j++)
      x[Math.round(at * rate) + j] =
        0.6 * Math.exp((-j / rate) * 25) * Math.sin((2 * Math.PI * 85 * j) / rate);
  const b = analyzeSamples(x, { rate, bpm: 120 });
  for (const t of [0.35, 0.85, 2.7, 3.2])
    assert.ok(b.observed.onsets.some((e) => Math.abs(e.tSec - t) <= 0.021));
  for (const k of ['downbeats', 'quietAccents', 'dropHits', 'climaxKicks'])
    assert.ok(b.observed[k].every((t) => t < 1.1 || t >= 2.69));
  assert.ok(b.theoreticalGrid.beats.some((t) => t > 1.2 && t < 2.5));
});
test('low-band recovery under audible melody is measured, the source edge is not a kick', () => {
  const rate = 16000,
    x = new Float32Array(4 * rate);
  for (let i = 0; i < x.length; i++) {
    const t = i / rate;
    x[i] =
      0.13 * Math.sin(2 * Math.PI * 524 * t) +
      (t < 1.5 || t >= 2.1 ? 0.38 * Math.sin(2 * Math.PI * 95 * t) : 0) +
      (t >= 2.1 ? 0.23 * Math.sin(2 * Math.PI * 58 * t) * Math.exp(-(t - 2.1) * 13) : 0);
  }
  const b = analyzeSamples(x);
  assert.ok(
    b.observed.lowBandDropouts.some((d) => d.startSec > 1.4 && Math.abs(d.recoverySec - 2.1) < 0.025),
  );
  assert.ok(b.observed.dropHits.some((t) => Math.abs(t - 2.1) < 0.025));
  assert.ok(!b.observed.onsets.some((e) => e.tSec >= 3.94));
});
test('12-class harmony is measured locally, blank audio has no dominant pitch', () => {
  const rate = 16000,
    a = Float32Array.from(
      { length: rate * 2 },
      (_, i) => 0.3 * Math.sin((2 * Math.PI * (i < rate ? 440 : 261.6256) * i) / rate),
    );
  assert.equal(analyzeBgmHarmonyAt(a, rate, 0.5).pitchClass, 9);
  assert.equal(analyzeBgmHarmonyAt(a, rate, 1.5).pitchClass, 0);
  assert.equal(analyzeBgmHarmonyAt(new Float32Array(rate), rate, 0.5).pitchClass, null);
});
test('vocal-band protection is measured on the foley bus; organic tails go down to zero', () => {
  const sr = 24000,
    amp = (hz) => {
      const a = Float32Array.from({ length: sr }, (_, i) => Math.sin((2 * Math.PI * i * hz) / sr));
      const b = protectVocalBand(a, sr);
      return Math.sqrt(b.subarray(sr / 2).reduce((v, x) => v + x * x, 0) / (sr / 2));
    };
  assert.ok(amp(1000) < amp(70) * 0.2);
  assert.ok(amp(1000) < amp(7500) * 0.25);
  const slope = tailFade(Float32Array.of(1, 1, 1, 1, 1), 4);
  assert.ok(slope[2] > slope[3] && slope[3] > slope[4]);
  assert.ok(Math.abs(slope.at(-1)) <= 1 / 32768);
  for (const k of ['door', 'page', 'rain', 'clock', 'cloth', 'glass', 'wood', 'footstep'])
    assert.ok(Math.abs(synthOrganic(k).at(-1)) <= 1 / 32768);
});
test('attackAt drops head silence and is sample-accurate; UI aliases and unknown synthesis rejected', () => {
  const raw = Float32Array.of(0, 0, 0, 0.5, 1, 0.25, 0),
    bus = new Float32Array(17);
  assert.equal(placeCue(bus, raw, { rate: 100, atSec: 0.08, gainDb: 0 }).atSample, 8);
  assert.equal(bus[7], 0);
  assert.equal(bus[8], 0.5);
  for (const k of [
    'ui/click',
    'samples/UI/beep.wav',
    'notification-ping',
    'common/switch-click.mp3',
    'button_click',
  ])
    assert.ok(isBannedPlasticSample(k), k);
  assert.throws(() => synthOrganic('missing'));
  assert.throws(() => placeCue(bus, raw, { rate: 100, atSec: 0.08, attackAt: 7 }));
});
test('cross-correlation measures both signs, not a hardcoded AAC delay; silence is not proof', () => {
  let z = 145;
  const ref = Float32Array.from({ length: 16000 }, () => {
    z = (Math.imul(1664525, z) + 1013904223) >>> 0;
    return z / 2 ** 32 - 0.5;
  });
  for (const lag of [-111, 0, 173]) {
    const out = Float32Array.from(ref, (_, i) => (ref[i - lag] ?? 0) * 0.6);
    const m = correlateOffset(ref, out);
    assert.equal(m.status, 'measured');
    assert.equal(m.lagSamples, lag);
  }
  assert.equal(correlateOffset(new Float32Array(2000), ref).status, 'unmeasurable');
});
test('FFmpeg real master: byte-identical full dry WAV, exact SHA/range binding, optional organic mix, WAV + MP3 clicks', async (t) => {
  const p = await makeFixture();
  t.after(p.cleanup);
  const opts = {
    audio: p.audio,
    projectRoot: p.projectRoot,
    sourceOffsetSec: 0.65,
    duration: 2,
    rangeStart: 5,
    events: p.board.optionalFoley,
  };
  const full = path.join(p.parent, 'dry.wav');
  const dry = await mixAudio({ audio: p.audio, out: full });
  assert.equal(dry.deltaLu, 0);
  assert.deepEqual(await fs.readFile(p.audio), await fs.readFile(full));
  await assert.rejects(extractBeatEvents({ audio: p.audio, expectedSha256: '0'.repeat(64) }), /SHA-256/);
  await assert.rejects(
    extractBeatEvents({ audio: p.audio, sourceOffsetSec: 3, clipDurationSec: 4 }),
    /outside/,
  );
  const wet = path.join(p.parent, 'wet.wav'),
    r = await mixAudio({ ...opts, out: wet, enabled: true });
  assert.equal(r.mode, 'organic');
  assert.ok(r.rendered.truePeakDbtp <= (r.original.truePeakDbtp > -1 ? r.original.truePeakDbtp + 0.1 : -1));
  assert.ok(Math.abs(r.deltaLu) <= 1);
  assert.equal(r.placements[0].atSample, 21600);
  const offset = await measureAudioOffset(p.audio, wet, { sourceOffsetSec: 0.65, duration: 2 });
  assert.equal(offset.status, 'measured');
  assert.equal(offset.offsetSec, 0);
  const sampleFile = path.join(p.projectRoot, 'assets', 'foley.wav');
  const sr = 24000,
    signal = new Float32Array(sr);
  signal.set(
    Float32Array.from({ length: 1200 }, (_, i) => 0.3 * Math.sin(i * 0.09)),
    1200,
  );
  await fs.writeFile(sampleFile, encodeWav([signal], sr));
  const sampled = await mixAudio({
    ...opts,
    out: path.join(p.parent, 'sample.wav'),
    enabled: true,
    events: [{ atSec: 5.25, sample: 'assets/foley.wav', attackAt: 0.05, gainDb: -22 }],
  });
  assert.equal(sampled.placements[0].atSample, 12000);
  assert.equal(sampled.placements[0].attackAt, 0.05);
  await assert.rejects(
    mixAudio({ ...opts, out: wet, enabled: true, events: [{ atSec: 5.3, kind: 'ui/click' }] }),
    /Plastic/,
  );
  for (const ext of ['wav', 'mp3']) {
    const file = path.join(p.parent, 'check.' + ext),
      click = await beatClick({
        audio: p.audio,
        storyboard: p.board,
        beats: p.beats,
        out: file,
        grid: ext === 'mp3',
      });
    assert.ok(click.count > 0);
    assert.ok((await probe(file)).audio);
    assert.ok((await decodeMono(file, { rate: 8000 })).length >= 15500);
  }
  // An independent real AAC encode with 80ms of encoded head silence must measure 80ms late.
  const delayed = path.join(p.parent, 'late.m4a');
  await ffmpeg([
    '-loglevel',
    'error',
    '-ss',
    '0.650',
    '-t',
    '2',
    '-i',
    p.audio,
    '-af',
    'adelay=80:all=1',
    '-c:a',
    'aac',
    delayed,
  ]);
  const lag = await measureAudioOffset(p.audio, delayed, { sourceOffsetSec: 0.65, duration: 2 });
  assert.equal(lag.status, 'measured');
  assert.ok(Math.abs(lag.offsetSec - 0.08) < 0.002, JSON.stringify(lag));
});

function metronome(duration, tempo, rate = 8000) {
  const x = new Float32Array(duration * rate),
    beats = [];
  for (let t = 0.2, i = 0; t < duration - 0.08; t += 60 / tempo(t), i++) {
    beats.push(t);
    const at = Math.round(t * rate);
    for (let j = 0; j < rate * 0.075; j++)
      x[at + j] =
        (i % 4 === 0 ? 0.8 : 0.27) * Math.exp((-j / rate) * 36) * Math.sin((2 * Math.PI * 83 * j) / rate);
  }
  return { x, beats, rate };
}
test('240s 117.3 BPM track retains bar phase; changing tempo does not drift into an adjacent beat', (t) => {
  for (const [duration, tempo] of [
    [240, () => 117.3],
    [90, (t) => 110 + (10 * t) / 90],
  ]) {
    const { x, beats, rate } = metronome(duration, tempo),
      r = analyzeSamples(x, { rate });
    assert.ok(Math.abs(r.theoreticalGrid.bpm - (duration === 240 ? 117.3 : 115)) < 0.15);
    const bars = beats.filter((_, i) => i % 4 === 0),
      down = r.observed.downbeats;
    const maxError = Math.max(...bars.map((t) => Math.min(...down.map((d) => Math.abs(t - d)))));
    assert.ok(maxError < 0.026, `bar timing error ${maxError}`);
    assert.ok(down.length >= bars.length - 1);
    t.diagnostic(
      JSON.stringify({
        duration,
        bpm: r.theoreticalGrid.bpm,
        downbeats: down.length,
        maxErrorMs: Math.round(maxError * 1000),
      }),
    );
  }
});
test('-30 versus -6 dBFS: same observed times and fractional tempo; isolated intro notes are not drops', () => {
  const { x, rate } = metronome(12, () => 117.3),
    at = (db) =>
      analyzeSamples(
        x.map((v) => v * 10 ** (db / 20)),
        { rate },
      );
  const a = at(-30),
    b = at(-6);
  for (const k of ['strongOnsets', 'trackedBeats', 'downbeats', 'dropHits', 'climaxKicks'])
    assert.deepEqual(a.observed[k], b.observed[k]);
  assert.deepEqual(a.theoreticalGrid, b.theoreticalGrid);
  const isolated = new Float32Array(rate * 3);
  for (const t of [0.4, 1.5, 2.6])
    isolated.set(x.subarray(Math.round(0.2 * rate), Math.round(0.275 * rate)), Math.round(t * rate));
  assert.deepEqual(analyzeSamples(isolated, { rate }).observed.dropHits, []);
});
